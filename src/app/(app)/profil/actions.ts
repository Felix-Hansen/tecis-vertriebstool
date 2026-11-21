"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { done, fail, getSession, type ActionResult } from "@/lib/auth";
import { getConfig } from "@/lib/data";
import { firstError, zNum, zText } from "@/lib/forms";
import { funnelSteps } from "@/lib/funnel";

export async function saveProfile(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const parsed = z.object({ full_name: zText(120), avg_volume: zNum.pipe(z.number().min(1000, "Bitte ein realistisches Volumen je Abschluss angeben.")) }).safeParse({
    full_name: formData.get("full_name"),
    avg_volume: formData.get("avg_volume"),
  });
  if (!parsed.success) return fail(firstError(parsed.error));

  const { activityTypes } = await getConfig();
  const rates: Record<string, number> = {};
  for (const step of funnelSteps(activityTypes)) {
    const pct = Number(formData.get(`rate_${step.key}`));
    if (Number.isFinite(pct) && pct >= 5 && pct <= 100) rates[step.key] = pct / 100;
  }
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.full_name, funnel: { avg_volume: parsed.data.avg_volume, rates } })
    .eq("id", userId);
  if (error) return fail("Dein Profil konnte nicht gespeichert werden.");
  revalidatePath("/", "layout");
  return done("Gespeichert.");
}

export async function changePassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase } = await getSession();
  const password = String(formData.get("password") ?? "");
  if (password.length < 10) return fail("Das neue Passwort braucht mindestens 10 Zeichen.");
  if (password !== String(formData.get("password_repeat") ?? "")) return fail("Die beiden Passwörter stimmen nicht überein.");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return fail("Das Passwort konnte nicht geändert werden.");
  return done("Dein Passwort wurde geändert.");
}
