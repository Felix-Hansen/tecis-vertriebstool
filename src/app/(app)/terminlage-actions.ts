"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { done, fail, getSession, type ActionResult } from "@/lib/auth";
import { addDays, isoWeekday, todayISO } from "@/lib/dates";
import { zDate } from "@/lib/forms";

const numberOrNull = z.number().int().min(0).max(200).nullable();

/** Speichert Ist (stehende Termine) und optional ein eigenes Ziel für eine Woche. */
export async function saveTerminlage(weekStart: string, booked: number | null, target: number | null): Promise<boolean> {
  const { supabase, userId } = await getSession();
  const parsed = z.object({ week: zDate, booked: numberOrNull, target: numberOrNull }).safeParse({ week: weekStart, booked, target });
  if (!parsed.success || isoWeekday(parsed.data.week) !== 1) return false;
  const { error } = await supabase.from("week_plans").upsert(
    {
      user_id: userId,
      week_start: parsed.data.week,
      appointments_booked: parsed.data.booked,
      appointments_target: parsed.data.target,
      booked_at: new Date().toISOString(),
    },
    { onConflict: "user_id,week_start" },
  );
  if (error) return false;
  revalidatePath("/");
  revalidatePath("/planung");
  return true;
}

/**
 * Engpass-Dialog: Die Person benennt selbst, woran es gerade hakt, und wählt ihre nächsten Schritte.
 * Die Schritte werden zu Aufgaben; die Einschätzung bleibt privat.
 */
export async function saveEngpass(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const week = zDate.safeParse(formData.get("week_start"));
  if (!week.success || isoWeekday(week.data) !== 1) return fail("Ungültige Woche.");
  const engpass = String(formData.get("engpass") ?? "").trim().slice(0, 120);
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);
  const measures = [...new Set(formData.getAll("massnahme").map((m) => String(m).trim().slice(0, 200)).filter(Boolean))].slice(0, 5);
  if (!engpass) return fail("Wähle zuerst aus, wo es gerade am meisten hakt.");
  if (!measures.length) return fail("Nimm dir mindestens einen konkreten Schritt vor.");

  const { data: before } = await supabase
    .from("checkins")
    .select("answers")
    .eq("user_id", userId)
    .eq("week_start", week.data)
    .eq("kind", "terminlage")
    .maybeSingle();
  const known = new Set((before?.answers as { massnahmen?: string[] } | null)?.massnahmen ?? []);

  const { error } = await supabase.from("checkins").upsert(
    {
      user_id: userId,
      week_start: week.data,
      kind: "terminlage",
      answers: { engpass, ...(note ? { notiz: note } : {}), massnahmen: measures },
      shared_with_upline: false,
    },
    { onConflict: "user_id,week_start,kind" },
  );
  if (error) return fail("Das konnte nicht gespeichert werden.");

  const fresh = measures.filter((m) => !known.has(m));
  if (fresh.length) {
    // Fällig bis Mittwoch der betreffenden Woche – früh genug, um die Terminlage noch zu drehen.
    const wednesday = addDays(week.data, 2);
    const due = wednesday < todayISO() ? todayISO() : wednesday;
    await supabase.from("tasks").insert(fresh.map((title) => ({ user_id: userId, title, due_date: due, priority: "hoch", source: "checkin" })));
  }
  revalidatePath("/", "layout");
  return done();
}
