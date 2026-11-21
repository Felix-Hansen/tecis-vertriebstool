import "server-only";
import { getSession } from "@/lib/auth";
import { getConfig } from "@/lib/data";
import { addDays, isoWeekday, isoWeekNumber, monthLabel, monthStart, todayISO, weekStart } from "@/lib/dates";
import { readTargets, resolveFunnel } from "@/lib/funnel";

export type TerminlageWeek = {
  weekStart: string;
  label: string; // "Diese Woche" / "Kommende Woche"
  kw: number;
  /** Aus dem Monatsziel abgeleitet: was diese Woche nötig ist, um den Monat zu schaffen */
  suggested: number | null;
  /** Eigenes Ziel, falls die Person es angepasst hat */
  ownTarget: number | null;
  booked: number | null;
  monthName: string;
  monthTarget: number;
  monthDone: number;
  /** In monthDone enthaltener Stand dieser Woche (für die sofortige Anzeige beim Zählen) */
  weekDone: number;
  weeksLeft: number;
  /** Bereits festgehaltene nächste Schritte aus dem Engpass-Dialog */
  measures: string[];
  bottleneck: string | null;
};

export type Terminlage = {
  weeks: [TerminlageWeek, TerminlageWeek];
  defaultIndex: 0 | 1;
  /** Anteil der Anrufe/Kontakte, die zu einem Termin führen (persönliche Quote) */
  contactRate: number;
};

/** Wochen, die zu einem Monat zählen: alle, deren Donnerstag im Monat liegt. */
function weeksOfMonth(month: string): string[] {
  const weeks: string[] = [];
  let w = weekStart(month);
  if (monthStart(addDays(w, 3)) !== month) w = addDays(w, 7);
  while (monthStart(addDays(w, 3)) === month) {
    weeks.push(w);
    w = addDays(w, 7);
  }
  return weeks;
}

/**
 * Terminlage für diese und die kommende Woche.
 * Wochenziel = (Monatsziel an Terminen − bisher erreichte Termine) ÷ verbleibende Wochen.
 * Wer hinten liegt, sieht also automatisch, was jetzt nötig wäre, um den Monat noch zu schaffen.
 */
export async function getTerminlage(): Promise<Terminlage> {
  const { supabase, userId, profile } = await getSession();
  const config = await getConfig();
  const today = todayISO();
  const thisWeek = weekStart(today);
  const nextWeek = addDays(thisWeek, 7);
  const apptKeys = config.activityTypes.filter((t) => t.is_active && t.is_appointment).map((t) => t.key);

  const months = [...new Set([monthStart(addDays(thisWeek, 3)), monthStart(addDays(nextWeek, 3))])];
  const allWeeks = [...new Set(months.flatMap(weeksOfMonth).concat([thisWeek, nextWeek]))].sort();
  const from = allWeeks[0]!;
  const to = allWeeks.at(-1)!;

  const [plansRes, weekRes, activityRes, checkinRes] = await Promise.all([
    supabase.from("month_plans").select("month, targets").eq("user_id", userId).in("month", months),
    supabase.from("week_plans").select("week_start, appointments_target, appointments_booked").eq("user_id", userId).gte("week_start", from).lte("week_start", to),
    supabase.from("v_activity_weekly").select("week_start, activity_key, count").eq("user_id", userId).gte("week_start", from).lte("week_start", to),
    supabase.from("checkins").select("week_start, answers").eq("user_id", userId).eq("kind", "terminlage").in("week_start", [thisWeek, nextWeek]),
  ]);

  const monthTarget = new Map<string, number>();
  for (const plan of plansRes.data ?? []) {
    const targets = readTargets(plan.targets);
    monthTarget.set(plan.month, apptKeys.reduce((s, k) => s + (targets[k] ?? 0), 0));
  }
  const weekRow = new Map((weekRes.data ?? []).map((w) => [w.week_start, w]));
  const counted = new Map<string, number>();
  for (const row of activityRes.data ?? []) {
    if (row.week_start && row.activity_key && apptKeys.includes(row.activity_key)) {
      counted.set(row.week_start, (counted.get(row.week_start) ?? 0) + Number(row.count ?? 0));
    }
  }
  const checkins = new Map((checkinRes.data ?? []).map((c) => [c.week_start, c.answers as { engpass?: string; massnahmen?: string[] }]));
  // Erreichte Termine einer Woche: die gemeldete Terminlage, sonst die gezählten Gespräche
  const done = (w: string) => weekRow.get(w)?.appointments_booked ?? counted.get(w) ?? 0;

  const build = (w: string, label: string): TerminlageWeek => {
    const month = monthStart(addDays(w, 3));
    const weeks = weeksOfMonth(month);
    const target = monthTarget.get(month) ?? 0;
    const past = weeks.filter((x) => x < w).reduce((s, x) => s + done(x), 0);
    const left = Math.max(1, weeks.filter((x) => x >= w).length);
    const row = weekRow.get(w);
    return {
      weekStart: w,
      label,
      kw: isoWeekNumber(w),
      suggested: target > 0 ? Math.ceil(Math.max(0, target - past) / left) : null,
      ownTarget: row?.appointments_target ?? null,
      booked: row?.appointments_booked ?? null,
      monthName: monthLabel(month).split(" ")[0]!,
      monthTarget: target,
      monthDone: weeks.filter((x) => x <= w).reduce((s, x) => s + done(x), 0),
      weekDone: done(w),
      weeksLeft: left,
      measures: checkins.get(w)?.massnahmen ?? [],
      bottleneck: checkins.get(w)?.engpass ?? null,
    };
  };

  const funnel = resolveFunnel(config.org.default_funnel, profile.funnel);
  return {
    weeks: [build(thisWeek, "Diese Woche"), build(nextWeek, "Kommende Woche")],
    // Ab Freitag richtet sich der Blick auf die kommende Woche.
    defaultIndex: isoWeekday(today) >= 5 ? 1 : 0,
    contactRate: Math.min(1, Math.max(0.05, Number(funnel.rates.kontakt ?? 0.5))),
  };
}
