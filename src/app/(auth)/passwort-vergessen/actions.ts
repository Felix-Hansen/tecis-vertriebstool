"use server";

import { after } from "next/server";
import { z } from "zod";
import { done, fail, type ActionResult } from "@/lib/auth";
import { createAnonClient } from "@/lib/supabase/server";

const schema = z.object({ email: z.string().trim().email("Bitte gib eine gültige E-Mail-Adresse ein.") });

export async function requestPasswordReset(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]!.message);

  // Antwort und Antwortzeit sind immer gleich: Niemand soll ablesen können, wer hier ein Konto hat.
  // Deshalb läuft der Versand erst nach der Antwort, und Fehler stehen nur im Serverprotokoll.
  after(async () => {
    const { error } = await createAnonClient().auth.resetPasswordForEmail(parsed.data.email);
    if (error) console.error("Passwort-E-Mail nicht verschickt:", error.code ?? error.message);
  });
  return done("Wenn es zu dieser Adresse ein Konto gibt, ist gleich eine E-Mail unterwegs. Schau auch im Spam-Ordner nach.");
}
