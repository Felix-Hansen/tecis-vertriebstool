"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { done, fail, requireAdmin, type ActionResult } from "@/lib/auth";
import { todayISO } from "@/lib/dates";
import { firstError, formObject, zBool, zDate, zId, zNum, zOptId, zOptNum, zOptText, zText } from "@/lib/forms";
import { createAdminClient } from "@/lib/supabase/server";

const refresh = () => revalidatePath("/", "layout");

/* ------------------------------ Karrierestufen ----------------------------- */

const levelSchema = z.object({
  id: zId,
  name: zText(80),
  provision_rate: zNum.pipe(z.number().max(100)),
  req_team_volume: zOptNum,
  req_own_volume: zOptNum,
  period: z.enum(["none", "since_start", "rolling_6m"]),
  quality_max_pct: zOptNum,
  area_caps: zOptText(40),
  profi_cap_pct: zOptNum,
  retention_pct: zNum.pipe(z.number().max(100)),
  qualification: zOptText(300),
  notes: zOptText(600),
  is_active: zBool,
});

export async function saveLevel(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  const parsed = levelSchema.safeParse({ is_active: false, ...formObject(formData) });
  if (!parsed.success) return fail(firstError(parsed.error));
  const { id, area_caps, ...values } = parsed.data;
  const caps = area_caps
    ? area_caps.split(/[\/,; ]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0 && n <= 100)
    : [];
  if (caps.some((c, i) => i > 0 && c <= caps[i - 1]!)) return fail("Die Bereichsregel muss aufsteigend sein, z. B. 40/70/90.");
  const { error } = await supabase.from("career_levels").update({ ...values, area_caps: caps.length ? caps : null }).eq("id", id);
  if (error) return fail("Die Stufe konnte nicht gespeichert werden.");
  refresh();
  return done();
}

/* --------------------------------- Personen -------------------------------- */

const createSchema = z.object({
  full_name: zText(120),
  email: z.string().trim().toLowerCase().email("Bitte eine gültige E-Mail-Adresse eingeben."),
  password: z.string().min(10, "Das Startpasswort braucht mindestens 10 Zeichen."),
  career_level_id: zId,
  manager_id: zOptId,
  start_date: zDate,
  is_admin: zBool,
});

/**
 * Legt Anmeldekonto und Profil an. Läuft über die Service-Rolle – deshalb zuerst die Admin-Prüfung,
 * und alle Bezüge (Stufe, Führungskraft) werden gegen die eigene Organisation geprüft.
 */
export async function createUser(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  const parsed = createSchema.safeParse({ is_admin: false, ...formObject(formData) });
  if (!parsed.success) return fail(firstError(parsed.error));
  const input = parsed.data;

  const { data: level } = await supabase.from("career_levels").select("id").eq("id", input.career_level_id).maybeSingle();
  if (!level) return fail("Unbekannte Karrierestufe.");
  if (input.manager_id) {
    const { data: manager } = await supabase.from("profiles").select("id").eq("id", input.manager_id).maybeSingle();
    if (!manager) return fail("Unbekannte Führungskraft.");
  }

  const admin = createAdminClient();
  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
  });
  if (authError || !created.user) {
    return fail(authError?.message.includes("already") ? "Für diese E-Mail-Adresse gibt es bereits ein Konto." : "Das Konto konnte nicht angelegt werden.");
  }
  const { error } = await admin.from("profiles").insert({
    id: created.user.id,
    org_id: profile.org_id,
    full_name: input.full_name,
    email: input.email,
    career_level_id: input.career_level_id,
    manager_id: input.manager_id,
    start_date: input.start_date,
    level_since: input.start_date,
    is_admin: input.is_admin,
  });
  if (error) {
    await admin.auth.admin.deleteUser(created.user.id);
    return fail("Das Profil konnte nicht angelegt werden.");
  }
  refresh();
  return done();
}

const updateSchema = z.object({
  id: zId,
  full_name: zText(120),
  career_level_id: zId,
  manager_id: zOptId,
  is_admin: zBool,
  is_active: zBool,
});

export async function updateUser(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await requireAdmin();
  const parsed = updateSchema.safeParse({ is_admin: false, is_active: false, ...formObject(formData) });
  if (!parsed.success) return fail(firstError(parsed.error));
  const { id, ...values } = parsed.data;
  if (values.manager_id === id) return fail("Eine Person kann nicht ihre eigene Führungskraft sein.");
  if (id === userId && (!values.is_admin || !values.is_active)) return fail("Du kannst dir die eigene Admin-Berechtigung nicht entziehen.");

  const { data: before } = await supabase.from("profiles").select("career_level_id, is_active").eq("id", id).maybeSingle();
  if (!before) return fail("Person nicht gefunden.");
  const levelChanged = before.career_level_id !== values.career_level_id;

  // Läuft mit der Sitzung des Admins: RLS und Trigger (z. B. Zyklusprüfung) greifen.
  const { error } = await supabase
    .from("profiles")
    .update({ ...values, ...(levelChanged ? { level_since: todayISO() } : {}) })
    .eq("id", id);
  if (error) return fail(error.message.includes("Zirkul") ? "Diese Zuordnung würde einen Kreis in der Hierarchie erzeugen." : "Die Änderung konnte nicht gespeichert werden.");

  if (before.is_active !== values.is_active) {
    // Deaktivierte Personen können sich nicht mehr anmelden.
    await createAdminClient().auth.admin.updateUserById(id, { ban_duration: values.is_active ? "none" : "876000h" });
  }
  refresh();
  return done();
}

/* -------------------------------- Stammdaten ------------------------------- */

const TABLES = ["activity_types", "product_categories", "task_types"] as const;

export async function saveConfigItem(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, profile } = await requireAdmin();
  const parsed = z
    .object({
      table: z.enum(TABLES),
      id: zOptId,
      name: zText(80),
      group_name: zOptText(80),
      is_active: zBool,
    })
    .safeParse({ is_active: false, ...formObject(formData) });
  if (!parsed.success) return fail(firstError(parsed.error));
  const { table, id, name, group_name, is_active } = parsed.data;
  const key = name
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")
    .slice(0, 40);

  let error;
  if (table === "product_categories") {
    const values = { name, group_name: group_name ?? "Sonstiges", is_active };
    ({ error } = id
      ? await supabase.from(table).update(values).eq("id", id)
      : await supabase.from(table).insert({ ...values, org_id: profile.org_id, sort_order: 999 }));
  } else {
    // Der Schlüssel bleibt nach dem Anlegen stabil (Pläne und Auswertungen beziehen sich darauf).
    ({ error } = id
      ? await supabase.from(table).update({ name, is_active }).eq("id", id)
      : await supabase.from(table).insert({ name, key, is_active, org_id: profile.org_id, sort_order: 999 }));
  }
  if (error) return fail(error.code === "23505" ? "Diesen Eintrag gibt es bereits." : "Der Eintrag konnte nicht gespeichert werden.");
  refresh();
  return done();
}
