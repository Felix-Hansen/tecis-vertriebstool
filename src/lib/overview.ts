import "server-only";
import { cache } from "react";
import { getSession } from "@/lib/auth";
import { fetchAll, getPlannedVolumes, getReportedVolumes, getSettledVolumes, getSubmittedVolumes, sumFor } from "@/lib/data";
import { readTargets } from "@/lib/funnel";

export const getMonthPlans = cache(async (month: string) => {
  const { supabase } = await getSession();
  return fetchAll((a, b) => supabase.from("month_plans").select("*").eq("month", month).range(a, b));
});

export const getWeekPlans = cache(async (weekStart: string) => {
  const { supabase } = await getSession();
  return fetchAll((a, b) => supabase.from("week_plans").select("*").eq("week_start", weekStart).range(a, b));
});

export type ActivityRow = { user_id: string; activity_key: string; count: number };

export const getWeekActivity = cache(async (weekStart: string): Promise<ActivityRow[]> => {
  const { supabase } = await getSession();
  const rows = await fetchAll((a, b) =>
    supabase.from("v_activity_weekly").select("user_id, activity_key, count").eq("week_start", weekStart).range(a, b),
  );
  return rows.map((r) => ({ user_id: r.user_id!, activity_key: r.activity_key!, count: Number(r.count ?? 0) }));
});

export const getMonthActivity = cache(async (month: string): Promise<ActivityRow[]> => {
  const { supabase } = await getSession();
  const rows = await fetchAll((a, b) =>
    supabase.from("v_activity_monthly").select("user_id, activity_key, count").eq("month", month).range(a, b),
  );
  return rows.map((r) => ({ user_id: r.user_id!, activity_key: r.activity_key!, count: Number(r.count ?? 0) }));
});

export function activityFor(rows: ActivityRow[], userId: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) if (r.user_id === userId) out[r.activity_key] = (out[r.activity_key] ?? 0) + r.count;
  return out;
}

export type MonthFigures = {
  target: number;
  targets: Record<string, number>;
  planConfirmed: boolean;
  hasPlan: boolean;
  planned: number; // für diesen Monat geplant (ohne verlorene)
  plannedOpen: number; // davon noch nicht gemeldet
  reported: number; // in diesem Monat gemeldet = "erreicht"
  submitted: number; // in diesem Monat eingereicht
  settled: number; // in diesem Monat abgerechnet (unabhängig vom Einreichungsmonat)
  commission: number;
};

/** Die Umsatzdimensionen einer Person für einen Monat – strikt getrennt. "Erreicht" ist das Gemeldete. */
export async function getMonthFigures(userId: string, month: string): Promise<MonthFigures> {
  const [plans, planned, reported, submitted, settled] = await Promise.all([
    getMonthPlans(month),
    getPlannedVolumes(),
    getReportedVolumes(),
    getSubmittedVolumes(),
    getSettledVolumes(),
  ]);
  const plan = plans.find((p) => p.user_id === userId);
  const plannedRow = planned.find((r) => r.user_id === userId && r.month === month);
  return {
    target: Number(plan?.target_volume ?? 0),
    targets: readTargets(plan?.targets),
    planConfirmed: plan?.status === "bestaetigt",
    hasPlan: Boolean(plan),
    planned: plannedRow?.volume ?? 0,
    plannedOpen: plannedRow?.open_volume ?? 0,
    reported: sumFor(reported, userId, month),
    submitted: sumFor(submitted, userId, month),
    settled: sumFor(settled.rows, userId, month),
    commission: settled.rows
      .filter((r) => r.user_id === userId && r.month === month)
      .reduce((s, r) => s + r.commission, 0),
  };
}
