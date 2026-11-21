"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { done, fail, getSession, type ActionResult } from "@/lib/auth";
import { firstError, formObject, zBool, zId, zOptDate, zOptId, zOptNum, zOptText, zText } from "@/lib/forms";
import type { ImageSuggestion } from "@/lib/goal-images";

const goalSchema = z.object({
  id: zOptId,
  title: zText(120),
  description: zOptText(),
  meaning: zOptText(),
  category: zText(40),
  target_date: zOptDate,
  target_amount: zOptNum,
  priority: z.coerce.number().int().min(1).max(3),
  progress_pct: z.coerce.number().int().min(0).max(100),
  status: z.enum(["aktiv", "erreicht", "pausiert"]),
  image_url: zOptText(600),
  image_credit: zOptText(160),
  is_north_star: zBool,
  shared_with_upline: zBool,
});

export async function saveGoal(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const parsed = goalSchema.safeParse({ is_north_star: false, shared_with_upline: false, ...formObject(formData) });
  if (!parsed.success) return fail(firstError(parsed.error));
  const { id, ...values } = parsed.data;

  // Erlaubt: Galeriebild, Foto per https, eigenes Foto im eigenen Speicherordner, eingebautes Motiv.
  const img = values.image_url;
  const ownUpload = new RegExp(`^storage:${userId}/[a-f0-9-]{36}\\.(jpg|png|webp)$`);
  if (img && !(img.startsWith("https://") || ownUpload.test(img) || /^motif:[a-z]{2,20}$/.test(img) || /^gallery:\d{1,5}$/.test(img))) {
    return fail("Dieses Bild kann nicht verwendet werden.");
  }
  if (!img?.startsWith("https://")) values.image_credit = null;

  if (values.is_north_star) {
    // Es gibt immer nur einen Leitstern.
    await supabase.from("vision_goals").update({ is_north_star: false }).eq("user_id", userId).eq("is_north_star", true);
  }
  const { error } = id
    ? await supabase.from("vision_goals").update(values).eq("id", id).eq("user_id", userId)
    : await supabase.from("vision_goals").insert({ ...values, user_id: userId });
  if (error) return fail("Das Ziel konnte nicht gespeichert werden.");
  revalidatePath("/", "layout");
  return done();
}

export async function setNorthStar(formData: FormData) {
  const { supabase, userId } = await getSession();
  const id = zId.safeParse(formData.get("id"));
  if (!id.success) return;
  await supabase.from("vision_goals").update({ is_north_star: false }).eq("user_id", userId).eq("is_north_star", true);
  await supabase.from("vision_goals").update({ is_north_star: true }).eq("id", id.data).eq("user_id", userId);
  revalidatePath("/", "layout");
}

export async function deleteGoal(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const id = zId.safeParse(formData.get("id"));
  if (!id.success) return fail("Ziel nicht gefunden.");
  const { error } = await supabase.from("vision_goals").delete().eq("id", id.data).eq("user_id", userId);
  if (error) return fail("Das Ziel konnte nicht gelöscht werden.");
  revalidatePath("/", "layout");
  return done();
}

/* ------------------------------ Bildvorschläge ----------------------------- */

type UnsplashPhoto = {
  id: string;
  urls: { small: string; regular: string };
  user: { name: string };
  links: { download_location: string };
};

/**
 * Sucht passende Fotos zum Ziel (Unsplash). Der Schlüssel liegt nur auf dem Server
 * (UNSPLASH_ACCESS_KEY); ohne Schlüssel bleibt die Auswahl bei eigenem Foto und Motiven.
 */
export async function searchImages(query: string): Promise<{ images: ImageSuggestion[]; message?: string }> {
  await getSession();
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) {
    return { images: [], message: "Die freie Bildsuche ist noch nicht eingerichtet. Wähle ein Bild aus der Galerie oder lade ein eigenes Foto hoch." };
  }
  const term = String(query).trim().slice(0, 80);
  if (!term) return { images: [] };
  try {
    const url = new URL("https://api.unsplash.com/search/photos");
    url.search = new URLSearchParams({ query: term, per_page: "12", orientation: "landscape", content_filter: "high", lang: "de" }).toString();
    const res = await fetch(url, { headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" }, cache: "no-store" });
    if (!res.ok) return { images: [], message: "Die Bildsuche ist gerade nicht erreichbar. Versuch es gleich noch einmal." };
    const body = (await res.json()) as { results: UnsplashPhoto[] };
    const images = body.results.map((p) => ({
      id: p.id,
      thumb: p.urls.small,
      full: p.urls.regular,
      credit: `Foto: ${p.user.name} / Unsplash`,
      downloadLocation: p.links.download_location,
    }));
    return { images, message: images.length ? undefined : "Dazu wurde nichts gefunden. Probier einen anderen Begriff." };
  } catch {
    return { images: [], message: "Die Bildsuche ist gerade nicht erreichbar." };
  }
}

/** Meldet die Auswahl an Unsplash (Pflicht laut deren Nutzungsbedingungen). */
export async function confirmImageChoice(downloadLocation: string): Promise<void> {
  await getSession();
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key || !downloadLocation.startsWith("https://api.unsplash.com/")) return;
  try {
    await fetch(downloadLocation, { headers: { Authorization: `Client-ID ${key}` }, cache: "no-store" });
  } catch {
    // Die Auswahl selbst funktioniert auch ohne diese Meldung.
  }
}
