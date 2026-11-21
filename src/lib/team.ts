import "server-only";
import { getSession } from "@/lib/auth";
import { evaluate, levelMap, nextStep, type Evaluation, type Level, type Profile } from "@/lib/career";
import { fetchAll, getConfig, getPlannedVolumes, getReportedVolumes, getSettledVolumes, getSubmittedVolumes, getTeam, sumFor } from "@/lib/data";
import { monthProgress, monthStart, todayISO, weekStart } from "@/lib/dates";
import { getMonthPlans, getWeekPlans } from "@/lib/overview";

export type MemberRow = {
  profile: Profile;
  depth: number;
  level: Level | undefined;
  target: number;
  planned: number;
  reported: number;
  submitted: number;
  settled: number;
  /** Gemeldet im Verhältnis zum Monatsziel */
  monthRatio: number;
  hasMonthPlan: boolean;
  hasWeekPlan: boolean;
  pipelineSubmitted: number;
  pipelineReported: number;
  pipelinePlanned: number;
  openTasks: number;
  overdueTasks: number;
  evaluation: Evaluation | null;
  teamSize: number;
};

/** Verdichtete Kennzahlen für mich und meine gesamte Downline (alles durch RLS gefiltert). */
export async function getTeamOverview() {
  const { supabase, userId } = await getSession();
  const today = todayISO();
  const month = monthStart(today);
  const [config, team, settled, submitted, reported, planned, monthPlans, weekPlans, pipeline, tasks, careerPlans] = await Promise.all([
    getConfig(),
    getTeam(),
    getSettledVolumes(),
    getSubmittedVolumes(),
    getReportedVolumes(),
    getPlannedVolumes(),
    getMonthPlans(month),
    getWeekPlans(weekStart(today)),
    fetchAll((a, b) => supabase.from("v_pipeline").select("*").range(a, b)),
    fetchAll((a, b) => supabase.from("v_open_tasks").select("*").range(a, b)),
    fetchAll((a, b) => supabase.from("career_plans").select("user_id, target_level_id").range(a, b)),
  ]);
  const byId = levelMap(config.levels);
  const pipelineBy = new Map(pipeline.map((p) => [p.user_id, p]));
  const tasksBy = new Map(tasks.map((t) => [t.user_id, t]));
  const planBy = new Map(monthPlans.map((p) => [p.user_id, p]));
  const weekBy = new Set(weekPlans.map((p) => p.user_id));
  const careerBy = new Map(careerPlans.map((p) => [p.user_id, p.target_level_id]));

  const rows: MemberRow[] = [];
  const walk = (profile: Profile, depth: number) => {
    const plan = planBy.get(profile.id);
    const target = Number(plan?.target_volume ?? 0);
    const sub = sumFor(submitted, profile.id, month);
    const rep = sumFor(reported, profile.id, month);
    const step = nextStep(config.levels, profile, careerBy.get(profile.id));
    const pipe = pipelineBy.get(profile.id);
    const task = tasksBy.get(profile.id);
    const children = team.tree.get(profile.id) ?? [];
    rows.push({
      profile,
      depth,
      level: profile.career_level_id ? byId.get(profile.career_level_id) : undefined,
      target,
      planned: planned.find((r) => r.user_id === profile.id && r.month === month)?.volume ?? 0,
      reported: rep,
      submitted: sub,
      settled: sumFor(settled.rows, profile.id, month),
      monthRatio: target > 0 ? rep / target : 0,
      hasMonthPlan: Boolean(plan),
      hasWeekPlan: weekBy.has(profile.id),
      pipelineSubmitted: Number(pipe?.submitted_volume ?? 0),
      pipelineReported: Number(pipe?.reported_volume ?? 0),
      pipelinePlanned: Number(pipe?.planned_volume ?? 0),
      openTasks: task?.open_tasks ?? 0,
      overdueTasks: task?.overdue_tasks ?? 0,
      evaluation: step
        ? evaluate({ person: profile, target: step, levels: config.levels, tree: team.tree, volumes: settled.index, today })
        : null,
      teamSize: children.length,
    });
    for (const child of children) walk(child, depth + 1);
  };
  walk(team.me, 0);

  return { rows, me: rows[0]!, month, today, expected: monthProgress(today), userId, team, config };
}

/** Zeilen eines Teilbereichs: die gewählte Person und alles darunter. */
export function subtree(rows: MemberRow[], rootId: string): MemberRow[] {
  const start = rows.findIndex((r) => r.profile.id === rootId);
  if (start < 0) return [];
  const out = [rows[start]!];
  for (let i = start + 1; i < rows.length && rows[i]!.depth > rows[start]!.depth; i++) out.push(rows[i]!);
  return out;
}

export function totals(rows: MemberRow[]) {
  const sum = (f: (r: MemberRow) => number) => rows.reduce((s, r) => s + f(r), 0);
  return {
    target: sum((r) => r.target),
    planned: sum((r) => r.planned),
    reported: sum((r) => r.reported),
    submitted: sum((r) => r.submitted),
    settled: sum((r) => r.settled),
    pipelineSubmitted: sum((r) => r.pipelineSubmitted),
    pipelineReported: sum((r) => r.pipelineReported),
    pipelinePlanned: sum((r) => r.pipelinePlanned),
    openTasks: sum((r) => r.openTasks),
    overdueTasks: sum((r) => r.overdueTasks),
  };
}
