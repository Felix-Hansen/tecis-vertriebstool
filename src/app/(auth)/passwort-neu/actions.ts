"use server";

import { redirect } from "next/navigation";
import { fail, type ActionResult } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function setNewPassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const tokenHash = String(formData.get("token_hash") ?? "");
  const password = String(formData.get("password") ?? "");
  if (password.length < 10) return fail("Das neue Passwort braucht mindestens 10 Zeichen.");
  if (password !== String(formData.get("password_repeat") ?? "")) return fail("Die beiden Passwörter stimmen nicht überein.");

  // Der Link wird erst hier eingelöst, nicht schon beim Öffnen: Viele Mailprogramme rufen Links
  // zur Prüfung vorab auf und würden ihn sonst verbrauchen.
  const supabase = await createClient();
  const { error: linkError } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
  if (linkError) return fail("Dieser Link ist abgelaufen oder wurde schon benutzt. Bitte fordere einen neuen an.");

  const { error } = await supabase.auth.updateUser({ password });
  // Gleiches Passwort wie bisher: Es gilt weiter, die Person ist angemeldet.
  if (error && error.code !== "same_password") {
    await supabase.auth.signOut({ scope: "local" });
    return fail("Das Passwort konnte nicht gespeichert werden. Bitte fordere einen neuen Link an.");
  }
  // Andere Geräte abmelden, falls jemand Fremdes das alte Passwort kannte.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/");
}
