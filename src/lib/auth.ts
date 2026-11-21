import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Sitzung der angemeldeten Person – einmal pro Anfrage.
 * Jede Seite und jede Server-Aktion ruft diese Funktion auf, bevor Daten gelesen oder geschrieben werden.
 */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (!profile || !profile.is_active) redirect("/kein-zugang");

  return { supabase, userId, profile };
});

export async function requireAdmin() {
  const session = await getSession();
  if (!session.profile.is_admin) redirect("/");
  return session;
}

export type ActionResult = { ok: boolean; error?: string; message?: string };

export const fail = (error: string): ActionResult => ({ ok: false, error });
export const done = (message?: string): ActionResult => ({ ok: true, message });
