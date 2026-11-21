import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/lib/supabase/database.types";

/**
 * Bildquellen eines Ziels (Spalte vision_goals.image_url):
 *   https://…            Foto aus den Vorschlägen (wird direkt beim Anbieter geladen)
 *   storage:<pfad>       eigenes Foto im privaten Speicherbereich "vision"
 *   motif:<schlüssel>    eines der eingebauten Motive
 *   null                 Standardmotiv des Ziels
 */
export type GoalWithImage = Tables<"vision_goals"> & { image_src: string | null; motif: string };

export async function withImages(
  supabase: SupabaseClient<Database>,
  goals: Tables<"vision_goals">[],
): Promise<GoalWithImage[]> {
  const paths = goals.map((g) => g.image_url).filter((u): u is string => !!u && u.startsWith("storage:")).map((u) => u.slice(8));
  const signed = new Map<string, string>();
  if (paths.length) {
    const { data } = await supabase.storage.from("vision").createSignedUrls(paths, 60 * 60);
    for (const item of data ?? []) if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
  }
  return goals.map((g) => {
    const url = g.image_url;
    let image_src: string | null = null;
    if (url?.startsWith("https://")) image_src = url;
    else if (url?.startsWith("storage:")) image_src = signed.get(url.slice(8)) ?? null;
    return { ...g, image_src, motif: url?.startsWith("motif:") ? url.slice(6) : g.id };
  });
}

export type ImageSuggestion = {
  id: string;
  thumb: string;
  full: string;
  credit: string;
  downloadLocation: string;
};
