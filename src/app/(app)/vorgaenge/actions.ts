"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { done, fail, getSession, type ActionResult } from "@/lib/auth";
import { getConfig } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { firstError, formObject, zBool, zDate, zId, zMonth, zNum, zOptDate, zOptId, zOptNum, zOptText, zText } from "@/lib/forms";

function refresh() {
  revalidatePath("/vorgaenge");
  revalidatePath("/aufgaben");
  revalidatePath("/", "layout");
}

async function myRate(): Promise<number> {
  const { profile } = await getSession();
  const { levels } = await getConfig();
  return Number(levels.find((l) => l.id === profile.career_level_id)?.provision_rate ?? 0);
}

const dealSchema = z.object({
  id: zOptId,
  customer_ref: zText(60),
  product_category_id: zOptId,
  product_name: zOptText(120),
  partner_company: zOptText(120),
  meeting_type_id: zOptId,
  appointment_date: zOptDate,
  planned_month: zMonth,
  planned_volume: zNum,
  is_own_contract: zBool,
  note: zOptText(1000),
});

export async function saveDeal(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const parsed = dealSchema.safeParse({ is_own_contract: false, ...formObject(formData) });
  if (!parsed.success) return fail(firstError(parsed.error));
  const { id, ...values } = parsed.data;
  const expected_commission = Math.round(values.planned_volume * (await myRate())) / 1000;

  const { error } = id
    ? await supabase.from("deals").update({ ...values, expected_commission }).eq("id", id).eq("user_id", userId)
    : await supabase.from("deals").insert({ ...values, expected_commission, user_id: userId });
  if (error) return fail("Der Vorgang konnte nicht gespeichert werden.");
  refresh();
  return done();
}

/** Geplant -> Gemeldet: Der Umsatz ist gemacht und wird gemeldet. Ab jetzt zählt er als erreicht. */
export async function reportDeal(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const parsed = z.object({ id: zId, reported_at: zDate, reported_volume: zNum }).safeParse(formObject(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (parsed.data.reported_at > todayISO()) return fail("Das Meldedatum kann nicht in der Zukunft liegen.");
  const { error } = await supabase
    .from("deals")
    .update({
      status: "gemeldet",
      reported_at: parsed.data.reported_at,
      reported_volume: parsed.data.reported_volume,
      expected_commission: Math.round(parsed.data.reported_volume * (await myRate())) / 1000,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", userId)
    .eq("status", "geplant");
  if (error) return fail("Der Vorgang konnte nicht gemeldet werden.");
  refresh();
  return done();
}

/** Schnellmeldung von der Startseite: legt den Vorgang direkt als gemeldet an. */
export async function reportSale(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const parsed = z
    .object({ customer_ref: zText(60), product_category_id: zOptId, product_name: zOptText(120), reported_volume: zNum, reported_at: zDate })
    .safeParse(formObject(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (parsed.data.reported_volume <= 0) return fail("Bitte gib das gemeldete Volumen an.");
  if (parsed.data.reported_at > todayISO()) return fail("Das Meldedatum kann nicht in der Zukunft liegen.");
  const { error } = await supabase.from("deals").insert({
    user_id: userId,
    customer_ref: parsed.data.customer_ref,
    product_category_id: parsed.data.product_category_id,
    product_name: parsed.data.product_name,
    status: "gemeldet",
    planned_month: parsed.data.reported_at.slice(0, 7) + "-01",
    planned_volume: parsed.data.reported_volume,
    reported_volume: parsed.data.reported_volume,
    reported_at: parsed.data.reported_at,
    expected_commission: Math.round(parsed.data.reported_volume * (await myRate())) / 1000,
  });
  if (error) return fail("Die Meldung konnte nicht gespeichert werden.");
  refresh();
  return done();
}

/** Gemeldet (oder geplant) -> Eingereicht: unterschrieben und offiziell übermittelt. */
export async function submitDeal(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const parsed = z.object({ id: zId, submitted_at: zDate, submitted_volume: zNum }).safeParse(formObject(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (parsed.data.submitted_at > todayISO()) return fail("Das Einreichungsdatum kann nicht in der Zukunft liegen.");
  const { error } = await supabase
    .from("deals")
    .update({
      status: "eingereicht",
      submitted_at: parsed.data.submitted_at,
      submitted_volume: parsed.data.submitted_volume,
      expected_commission: Math.round(parsed.data.submitted_volume * (await myRate())) / 1000,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", userId)
    .in("status", ["geplant", "gemeldet"]);
  if (error) return fail("Der Vorgang konnte nicht eingereicht werden.");
  refresh();
  return done();
}

/** Abrechnungsposition erfassen. Der Abrechnungsmonat ist unabhängig vom Einreichungsmonat. */
export async function settleDeal(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const parsed = z
    .object({
      deal_id: zId,
      settled_at: zDate,
      volume: zNum,
      commission: zOptNum,
      statement_label: zOptText(80),
      kind: z.enum(["abschluss", "storno", "korrektur"]),
    })
    .safeParse(formObject(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  if (parsed.data.settled_at > todayISO()) return fail("Das Abrechnungsdatum kann nicht in der Zukunft liegen.");
  const sign = parsed.data.kind === "storno" ? -1 : 1;
  const volume = sign * Math.abs(parsed.data.volume);
  const commission =
    parsed.data.commission !== null ? sign * Math.abs(parsed.data.commission) : Math.round(volume * (await myRate())) / 1000;
  const { error } = await supabase.from("settlements").insert({
    deal_id: parsed.data.deal_id,
    user_id: userId,
    settled_at: parsed.data.settled_at,
    statement_label: parsed.data.statement_label,
    kind: parsed.data.kind,
    volume,
    commission,
  });
  if (error) return fail("Die Abrechnung konnte nicht erfasst werden.");
  refresh();
  return done();
}

export async function markLost(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const id = zId.safeParse(formData.get("id"));
  if (!id.success) return fail("Vorgang nicht gefunden.");
  const { error } = await supabase.from("deals").update({ status: "verloren" }).eq("id", id.data).eq("user_id", userId).in("status", ["geplant", "gemeldet"]);
  if (error) return fail("Der Vorgang konnte nicht geändert werden.");
  refresh();
  return done();
}
