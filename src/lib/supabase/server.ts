import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "./database.types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

/** Client mit der Sitzung der angemeldeten Person. Alle Abfragen laufen durch Row Level Security. */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // In Server Components nicht erlaubt – die Sitzung wird in proxy.ts aufgefrischt.
        }
      },
    },
  });
}

/** Client ohne Sitzung und ohne besondere Rechte, z. B. zum Anfordern einer Passwort-E-Mail. */
export function createAnonClient() {
  return createPlainClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Service-Client: umgeht Row Level Security. Nur für Administrationsaufgaben verwenden,
 * die vorher ausdrücklich auf Admin-Berechtigung geprüft wurden (z. B. Benutzer anlegen).
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY ist nicht gesetzt");
  return createPlainClient<Database>(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
