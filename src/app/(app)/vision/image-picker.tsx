"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, ImagePlus, Loader2, Search } from "lucide-react";
import clsx from "clsx";
import { GoalArt } from "@/components/goal-art";
import { Input } from "@/components/ui";
import { galleryCredit, galleryFor, gallerySrc, galleryThumb } from "@/lib/gallery";
import type { ImageSuggestion } from "@/lib/goal-images";
import { createClient } from "@/lib/supabase/client";
import { confirmImageChoice, searchImages } from "./actions";

const MOTIFS = ["aufbruch", "horizont", "wachstum", "freiraum", "zuhause", "gipfel"];

type Selection = { value: string; preview: string | null; credit: string | null };

/**
 * Bildauswahl für ein Ziel: Fotovorschläge passend zum Ziel, ein eigenes Foto oder ein Motiv.
 * Das Ergebnis steht in zwei versteckten Feldern (image_url, image_credit).
 */
export function ImagePicker({
  userId,
  initialValue,
  initialPreview,
  initialCredit,
  defaultQuery,
  initialCategory,
}: {
  userId: string;
  initialValue: string | null;
  initialPreview: string | null;
  initialCredit: string | null;
  defaultQuery: string;
  initialCategory: string;
}) {
  const [selection, setSelection] = useState<Selection>({ value: initialValue ?? "", preview: initialPreview, credit: initialCredit });
  const [query, setQuery] = useState(defaultQuery);
  const [results, setResults] = useState<ImageSuggestion[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState(initialCategory);
  const [showAll, setShowAll] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Die Galerie folgt dem gewählten Lebensbereich im Formular.
  useEffect(() => {
    const select = rootRef.current?.closest("form")?.querySelector<HTMLSelectElement>('select[name="category"]');
    if (!select) return;
    const onChange = () => setCategory(select.value);
    select.addEventListener("change", onChange);
    return () => select.removeEventListener("change", onChange);
  }, []);
  const gallery = galleryFor(category);
  const matching = gallery.filter((g) => g.categories.includes(category)).length;
  const visible = showAll ? gallery : gallery.slice(0, Math.max(8, matching));

  const search = () =>
    startSearch(async () => {
      // Ohne eigenen Suchbegriff nehmen wir den Titel des Ziels aus dem Formular.
      const title = rootRef.current?.closest("form")?.querySelector<HTMLInputElement>('input[name="title"]')?.value ?? "";
      const term = (query || title).trim();
      if (!term) {
        setNotice("Gib deinem Ziel zuerst einen Namen oder einen Suchbegriff.");
        return;
      }
      if (!query) setQuery(term);
      const res = await searchImages(term);
      setNotice(res.message ?? null);
      setResults(res.images);
    });

  const choosePhoto = (img: ImageSuggestion) => {
    setSelection({ value: img.full, preview: img.thumb, credit: img.credit });
    void confirmImageChoice(img.downloadLocation);
  };

  const upload = async (file: File) => {
    setNotice(null);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setNotice("Bitte ein Foto im Format JPG, PNG oder WebP wählen.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setNotice("Das Foto ist größer als 5 MB. Bitte wähle ein kleineres.");
      return;
    }
    setUploading(true);
    try {
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await createClient().storage.from("vision").upload(path, file, { contentType: file.type });
      if (error) {
        setNotice("Das Foto konnte nicht hochgeladen werden.");
        return;
      }
      setSelection({ value: `storage:${path}`, preview: URL.createObjectURL(file), credit: null });
    } finally {
      setUploading(false);
    }
  };

  const motifSelected = (m: string) => selection.value === `motif:${m}`;

  return (
    <div ref={rootRef} className="sm:col-span-2">
      <input type="hidden" name="image_url" value={selection.value} />
      <input type="hidden" name="image_credit" value={selection.credit ?? ""} />
      <p className="mb-1.5 text-sm font-medium text-ink">Wie sieht dein Ziel aus?</p>
      <p className="mb-3 text-xs leading-relaxed text-muted">
        Wähle das Bild, bei dem du sofort spürst: Darauf habe ich richtig Lust. Es begleitet dich auf deiner Startseite.
      </p>

      {/* aktuelle Auswahl */}
      <div className="relative mb-4 h-56 overflow-hidden rounded-2xl bg-navy-800">
        {selection.preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={selection.preview} alt="Gewähltes Bild" className="size-full object-cover" />
        ) : (
          <GoalArt seed={selection.value.startsWith("motif:") ? selection.value.slice(6) : "standard"} className="size-full" />
        )}
        {selection.credit && (
          <span className="absolute right-2 bottom-2 rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-white backdrop-blur">{selection.credit}</span>
        )}
      </div>

      {/* Galerie: passende Fotos zuerst */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {visible.map((img) => {
          const value = `gallery:${img.id}`;
          const on = selection.value === value;
          return (
            <button
              key={img.id}
              type="button"
              onClick={() => setSelection({ value, preview: gallerySrc(img.id), credit: galleryCredit(img) })}
              title={img.label}
              aria-label={img.label}
              aria-pressed={on}
              className={clsx("group relative aspect-[8/5] overflow-hidden rounded-xl ring-offset-2 transition-all duration-300 hover:scale-[1.04]", on && "ring-3 ring-sky-500")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={galleryThumb(img.id)} alt="" loading="lazy" className="size-full object-cover" />
              {on && (
                <span className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-sky-500 text-white">
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      {!showAll && visible.length < gallery.length && (
        <button type="button" onClick={() => setShowAll(true)} className="mt-3 text-sm font-medium text-sky-500 hover:underline">
          Alle {gallery.length} Bilder zeigen
        </button>
      )}

      {/* Bildsuche */}
      <p className="mt-5 mb-2 text-xs text-muted">Nichts Passendes dabei? Such nach deinem eigenen Bild:</p>
      <div className="flex gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              search();
            }
          }}
          placeholder="Suchbegriff, z. B. Haus mit Garten"
          aria-label="Bilder suchen"
        />
        <button
          type="button"
          onClick={search}
          disabled={searching}
          className="flex shrink-0 items-center gap-2 rounded-full bg-sand-200 px-5 text-sm font-medium text-ink transition-colors hover:bg-sand-300 disabled:opacity-60"
        >
          {searching ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} Suchen
        </button>
      </div>
      {notice && <p className="mt-2 text-xs leading-relaxed text-muted">{notice}</p>}

      {results && results.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {results.map((img) => (
            <button
              key={img.id}
              type="button"
              onClick={() => choosePhoto(img)}
              title={img.credit}
              className={clsx(
                "group relative aspect-[4/3] overflow-hidden rounded-xl ring-offset-2 transition-all duration-300 hover:scale-[1.03]",
                selection.value === img.full && "ring-3 ring-sky-500",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.thumb} alt="" loading="lazy" className="size-full object-cover" />
              {selection.value === img.full && (
                <span className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-sky-500 text-white">
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* eigenes Foto oder Motiv */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="flex h-10 items-center gap-2 rounded-full bg-sand-200 px-4 text-sm font-medium text-ink transition-colors hover:bg-sand-300 disabled:opacity-60"
        >
          {uploading ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} Eigenes Foto
        </button>
        <span className="text-xs text-muted">oder ein Motiv:</span>
        {MOTIFS.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setSelection({ value: `motif:${m}`, preview: null, credit: null })}
            aria-label={`Motiv ${m}`}
            aria-pressed={motifSelected(m)}
            className={clsx(
              "h-10 w-14 overflow-hidden rounded-lg ring-offset-2 transition-all duration-300 hover:scale-105",
              motifSelected(m) && "ring-3 ring-sky-500",
            )}
          >
            <GoalArt seed={m} className="size-full" />
          </button>
        ))}
      </div>
    </div>
  );
}
