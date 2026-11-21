import "server-only";
import { cache } from "react";
import { getSession } from "@/lib/auth";
import { buildTree, descendants, indexVolumes, type MonthlyVolume, type Profile } from "@/lib/career";
import { addMonths, todayISO } from "@/lib/dates";

/** Lädt alle Zeilen einer Abfrage seitenweise (die API liefert höchstens 1000 Zeilen pro Aufruf). */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const size = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < size) break;
  }
  return rows;
}

/** Stammdaten der Organisation (Karrierestufen, Gesprächsarten, Produktarten, Aufgabenarten). */
export const getConfig = cache(async () => {
  const { supabase, profile } = await getSession();
  const [levels, activityTypes, productCategories, taskTypes, org] = await Promise.all([
    supabase.from("career_levels").select("*").order("sort_order"),
    supabase.from("activity_types").select("*").order("sort_order"),
    supabase.from("product_categories").select("*").order("sort_order"),
    supabase.from("task_types").select("*").order("sort_order"),
    supabase.from("organizations").select("*").eq("id", profile.org_id).single(),
  ]);
  return {
    levels: levels.data ?? [],
    activityTypes: activityTypes.data ?? [],
    productCategories: productCategories.data ?? [],
    taskTypes: taskTypes.data ?? [],
    org: org.data!,
  };
});

/** Alle Profile, die ich sehen darf (Row Level Security entscheidet). */
export const getVisibleProfiles = cache(async (): Promise<Profile[]> => {
  const { supabase } = await getSession();
  return fetchAll((from, to) => supabase.from("profiles").select("*").order("full_name").range(from, to));
});

/** Ich und meine Downline als Baum. */
export const getTeam = cache(async () => {
  const { userId, profile } = await getSession();
  const all = (await getVisibleProfiles()).filter((p) => p.is_active);
  const tree = buildTree(all);
  const downline = descendants(tree, userId);
  return { me: profile, tree, downline, members: [profile, ...downline], all };
});

/** Abgerechnetes Netto-Volumen je Person und Monat (letzte 36 Monate), als Index nach Person. */
export const getSettledVolumes = cache(async () => {
  const { supabase } = await getSession();
  const from = addMonths(todayISO(), -36);
  const rows = await fetchAll((a, b) =>
    supabase.from("v_settled_monthly").select("user_id, month, volume, commission").gte("month", from).range(a, b),
  );
  const clean = rows
    .filter((r) => r.user_id && r.month)
    .map((r) => ({
      user_id: r.user_id!,
      month: r.month!,
      volume: Number(r.volume ?? 0),
      commission: Number(r.commission ?? 0),
    }));
  return { rows: clean, index: indexVolumes(clean as MonthlyVolume[]) };
});

export type MonthRow = { user_id: string; month: string; volume: number };

export const getSubmittedVolumes = cache(async (): Promise<MonthRow[]> => {
  const { supabase } = await getSession();
  const from = addMonths(todayISO(), -12);
  const rows = await fetchAll((a, b) =>
    supabase.from("v_submitted_monthly").select("user_id, month, volume").gte("month", from).range(a, b),
  );
  return rows.map((r) => ({ user_id: r.user_id!, month: r.month!, volume: Number(r.volume ?? 0) }));
});

/** Gemeldetes Volumen je Person und Monat – die zentrale Erfolgsgröße ("erreicht"). */
export const getReportedVolumes = cache(async (): Promise<MonthRow[]> => {
  const { supabase } = await getSession();
  const from = addMonths(todayISO(), -12);
  const rows = await fetchAll((a, b) =>
    supabase.from("v_reported_monthly").select("user_id, month, volume").gte("month", from).range(a, b),
  );
  return rows.map((r) => ({ user_id: r.user_id!, month: r.month!, volume: Number(r.volume ?? 0) }));
});

export const getReportedWeek = cache(async (weekStart: string): Promise<Map<string, number>> => {
  const { supabase } = await getSession();
  const rows = await fetchAll((a, b) =>
    supabase.from("v_reported_weekly").select("user_id, volume").eq("week_start", weekStart).range(a, b),
  );
  return new Map(rows.map((r) => [r.user_id!, Number(r.volume ?? 0)]));
});

export type PlannedRow = MonthRow & { open_volume: number; open_deals: number };

export const getPlannedVolumes = cache(async (): Promise<PlannedRow[]> => {
  const { supabase } = await getSession();
  const from = addMonths(todayISO(), -12);
  const rows = await fetchAll((a, b) =>
    supabase.from("v_planned_monthly").select("user_id, month, volume, open_volume, open_deals").gte("month", from).range(a, b),
  );
  return rows.map((r) => ({
    user_id: r.user_id!,
    month: r.month!,
    volume: Number(r.volume ?? 0),
    open_volume: Number(r.open_volume ?? 0),
    open_deals: Number(r.open_deals ?? 0),
  }));
});

/** Summe einer Monatsreihe für eine Menge von Personen und einen Monat. */
export function sumFor(rows: MonthRow[], userIds: Set<string> | string, month: string): number {
  let total = 0;
  for (const r of rows) {
    if (r.month !== month) continue;
    if (typeof userIds === "string" ? r.user_id === userIds : userIds.has(r.user_id)) total += r.volume;
  }
  return total;
}
