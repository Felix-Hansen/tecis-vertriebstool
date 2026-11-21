"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { done, fail, getSession, type ActionResult } from "@/lib/auth";
import { getConfig } from "@/lib/data";
import { addDays, isoWeekday, monthStart, todayISO, weekStart } from "@/lib/dates";
import { firstError, zBool, zDate, zId, zMonth, zNum, zOptText } from "@/lib/forms";
import { readTargets } from "@/lib/funnel";

/** Liest alle Felder "t_<schlüssel>" als Aktivitätsziele – nur für bekannte Gesprächsarten. */
async function readActivityTargets(formData: FormData): Promise<Record<string, number>> {
  const { activityTypes } = await getConfig();
  const targets: Record<string, number> = {};
  for (const type of activityTypes) {
    const raw = formData.get(`t_${type.key}`);
    if (raw === null || raw === "") continue;
    const n = Math.round(Number(raw));
    if (Number.isFinite(n) && n >= 0 && n <= 10000) targets[type.key] = n;
  }
  return targets;
}

export async function saveMonthPlan(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const parsed = z.object({ month: zMonth, target_volume: zNum, note: zOptText(500) }).safeParse({
    month: formData.get("month"),
    target_volume: formData.get("target_volume"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return fail(firstError(parsed.error));
  const confirm = formData.get("intent") === "confirm";
  const { error } = await supabase.from("month_plans").upsert(
    {
      user_id: userId,
      month: parsed.data.month,
      target_volume: parsed.data.target_volume,
      targets: await readActivityTargets(formData),
      note: parsed.data.note,
      status: confirm ? "bestaetigt" : "entwurf",
      confirmed_at: confirm ? new Date().toISOString() : null,
    },
    { onConflict: "user_id,month" },
  );
  if (error) return fail("Der Monatsplan konnte nicht gespeichert werden.");
  revalidatePath("/planung");
  revalidatePath("/");
  return done(confirm ? "Monatsplan bestätigt. Das ist jetzt dein Kurs." : "Entwurf gespeichert.");
}

export async function saveWeekPlan(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const parsed = z.object({ week_start: zDate, target_volume: zNum, focus: zOptText(300) }).safeParse({
    week_start: formData.get("week_start"),
    target_volume: formData.get("target_volume") || "0",
    focus: formData.get("focus") ?? "",
  });
  if (!parsed.success) return fail(firstError(parsed.error));
  if (isoWeekday(parsed.data.week_start) !== 1) return fail("Ungültige Woche.");
  const { error } = await supabase.from("week_plans").upsert(
    {
      user_id: userId,
      week_start: parsed.data.week_start,
      target_volume: parsed.data.target_volume,
      targets: await readActivityTargets(formData),
      focus: parsed.data.focus,
      status: "bestaetigt",
      confirmed_at: new Date().toISOString(),
    },
    { onConflict: "user_id,week_start" },
  );
  if (error) return fail("Der Wochenplan konnte nicht gespeichert werden.");
  revalidatePath("/planung");
  revalidatePath("/");
  return done("Wochenplan bestätigt.");
}

/** Leitet Wochenziele aus dem Monatsplan ab (Monat ÷ 4,33, aufgerundet). Bleibt ein Entwurf bis zur Bestätigung. */
export async function deriveWeekPlan(formData: FormData) {
  const { supabase, userId } = await getSession();
  const week = zDate.safeParse(formData.get("week_start"));
  if (!week.success || isoWeekday(week.data) !== 1) return;
  // Die Woche zählt zu dem Monat, in dem ihr Donnerstag liegt.
  const month = monthStart(addDays(week.data, 3));
  const { data: plan } = await supabase.from("month_plans").select("*").eq("user_id", userId).eq("month", month).maybeSingle();
  if (!plan) return;
  const targets = Object.fromEntries(
    Object.entries(readTargets(plan.targets)).map(([k, v]) => [k, Math.ceil(v / 4.33)]),
  );
  await supabase.from("week_plans").upsert(
    {
      user_id: userId,
      week_start: week.data,
      target_volume: Math.round(Number(plan.target_volume) / 4.33 / 1000) * 1000,
      targets,
      status: "entwurf",
      confirmed_at: null,
    },
    { onConflict: "user_id,week_start" },
  );
  revalidatePath("/planung");
  revalidatePath("/");
}

/** Zählt eine Aktivität hoch oder runter. Gebucht wird auf den gewählten Tag (höchstens heute). */
export async function bumpActivity(activityTypeId: string, date: string, delta: 1 | -1): Promise<number | null> {
  const { supabase, userId } = await getSession();
  const parsed = z.object({ id: zId, date: zDate, delta: z.union([z.literal(1), z.literal(-1)]) }).safeParse({
    id: activityTypeId,
    date,
    delta,
  });
  if (!parsed.success || parsed.data.date > todayISO()) return null;
  const { data: existing } = await supabase
    .from("activity_entries")
    .select("id, count")
    .eq("user_id", userId)
    .eq("entry_date", parsed.data.date)
    .eq("activity_type_id", parsed.data.id)
    .maybeSingle();
  const next = Math.max(0, (existing?.count ?? 0) + parsed.data.delta);
  if (existing) {
    await supabase.from("activity_entries").update({ count: next }).eq("id", existing.id);
  } else if (next > 0) {
    await supabase.from("activity_entries").insert({
      user_id: userId,
      entry_date: parsed.data.date,
      activity_type_id: parsed.data.id,
      count: next,
    });
  }
  revalidatePath("/planung");
  revalidatePath("/");
  return next;
}

const checkinSchema = z.object({
  week_start: zDate,
  kind: z.enum(["start", "mitte", "abschluss"]),
  shared_with_upline: zBool,
});

/** Speichert die Reflexion; konkrete Maßnahmen werden zu Aufgaben für die kommenden Tage. */
export async function saveCheckin(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const parsed = checkinSchema.safeParse({
    week_start: formData.get("week_start"),
    kind: formData.get("kind"),
    shared_with_upline: formData.get("shared_with_upline") ?? false,
  });
  if (!parsed.success) return fail(firstError(parsed.error));
  if (weekStart(parsed.data.week_start) !== parsed.data.week_start) return fail("Ungültige Woche.");

  const answers: Record<string, string | string[]> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("a_") && typeof value === "string" && value.trim()) answers[key.slice(2)] = value.trim().slice(0, 2000);
  }
  const measures = formData
    .getAll("massnahme")
    .map((m) => String(m).trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 5);
  if (measures.length) answers.massnahmen = measures;
  if (!Object.keys(answers).length) return fail("Schreib mindestens einen Gedanken auf – ein Satz genügt.");

  const { data: before } = await supabase
    .from("checkins")
    .select("answers")
    .eq("user_id", userId)
    .eq("week_start", parsed.data.week_start)
    .eq("kind", parsed.data.kind)
    .maybeSingle();
  const known = new Set(((before?.answers as { massnahmen?: string[] } | null)?.massnahmen ?? []) as string[]);

  const { error } = await supabase.from("checkins").upsert(
    { user_id: userId, ...parsed.data, answers },
    { onConflict: "user_id,week_start,kind" },
  );
  if (error) return fail("Deine Reflexion konnte nicht gespeichert werden.");

  const fresh = measures.filter((m) => !known.has(m));
  if (fresh.length) {
    const due = parsed.data.kind === "abschluss" ? addDays(parsed.data.week_start, 11) : addDays(parsed.data.week_start, 4);
    await supabase.from("tasks").insert(
      fresh.map((title) => ({ user_id: userId, title, due_date: due, priority: "mittel", source: "checkin" })),
    );
  }
  revalidatePath("/planung");
  revalidatePath("/aufgaben");
  revalidatePath("/", "layout");
  return done();
}
