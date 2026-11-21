"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { done, fail, getSession, type ActionResult } from "@/lib/auth";
import { pathTo } from "@/lib/career";
import { getConfig } from "@/lib/data";
import { addMonths, monthsBetween, monthStart, todayISO } from "@/lib/dates";
import { firstError, formObject, zId, zMonth, zOptNum } from "@/lib/forms";

const schema = z.object({
  target_level_id: zId,
  target_date: zMonth,
  target_monthly_income: zOptNum,
});

/** Speichert das Karriereziel und verteilt die Zwischenstufen als Meilensteine bis zum Zieltermin. */
export async function saveCareerPlan(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId, profile } = await getSession();
  const parsed = schema.safeParse(formObject(formData));
  if (!parsed.success) return fail(firstError(parsed.error));

  const { levels } = await getConfig();
  const path = pathTo(levels, profile.career_level_id, parsed.data.target_level_id);
  if (!path.length) return fail("Diese Stufe ist von deiner aktuellen Position aus nicht erreichbar.");

  const today = monthStart(todayISO());
  if (parsed.data.target_date <= today) return fail("Bitte wähle einen Zielmonat in der Zukunft.");

  const { error } = await supabase.from("career_plans").upsert({
    user_id: userId,
    target_level_id: parsed.data.target_level_id,
    target_date: parsed.data.target_date,
    target_monthly_income: parsed.data.target_monthly_income,
  });
  if (error) return fail("Dein Ziel konnte nicht gespeichert werden.");

  const total = monthsBetween(today, parsed.data.target_date);
  await supabase.from("career_milestones").delete().eq("user_id", userId);
  await supabase.from("career_milestones").insert(
    path.map((level, i) => ({
      user_id: userId,
      level_id: level.id,
      planned_date: addMonths(today, Math.max(1, Math.round((total * (i + 1)) / path.length))),
    })),
  );

  revalidatePath("/karriere");
  revalidatePath("/");
  return done();
}
