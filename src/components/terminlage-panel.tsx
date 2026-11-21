"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Minus, Pencil, Plus, Sparkles } from "lucide-react";
import clsx from "clsx";
import { saveEngpass, saveTerminlage } from "@/app/(app)/terminlage-actions";
import { ActionForm, FormActions, Modal, SubmitButton } from "@/components/forms";
import { Input, Textarea } from "@/components/ui";
import type { Terminlage, TerminlageWeek } from "@/lib/terminlage";

/**
 * Engpässe und Anregungen. Bewusst als Fragen und Vorschläge formuliert:
 * Die Person entscheidet selbst, was sie sich vornimmt – oder schreibt etwas Eigenes.
 */
const BOTTLENECKS: { key: string; label: string; ideas: (missing: number, calls: number) => string[] }[] = [
  {
    key: "anrufe",
    label: "Ich telefoniere zu wenig",
    ideas: (_m, calls) => [`Telefonblock einplanen: ${calls} Anrufe bis Mittwoch`, "Jeden Tag vor 10 Uhr fünf Anrufe", "Wiedervorlagen durchgehen und anrufen"],
  },
  {
    key: "potenzial",
    label: "Mir fehlen Kontakte zum Anrufen",
    ideas: () => ["In jedem Termin nach zwei Empfehlungen fragen", "Vertragsabläufe und Jahreskontakte durchgehen", "Kampagnenliste abtelefonieren"],
  },
  {
    key: "ausfaelle",
    label: "Termine fallen aus oder werden verschoben",
    ideas: (missing) => ["Jeden Termin am Vortag kurz bestätigen", "Ausgefallene Termine am selben Tag neu vereinbaren", `${missing + 2} statt ${missing} Termine anpeilen – als Puffer`],
  },
  {
    key: "zeit",
    label: "Mir fehlt Zeit oder Struktur",
    ideas: () => ["Feste Telefonzeit im Kalender blocken", "Sonntagabend 15 Minuten die Woche planen", "Eine Aufgabe streichen, die mich gerade aufhält"],
  },
  {
    key: "antrieb",
    label: "Mir fehlt gerade der Antrieb",
    ideas: () => ["Mit dem leichtesten Anruf anfangen", "Mit meiner Führungskraft sprechen", "Mein Warum ansehen und einen Satz dazu aufschreiben"],
  },
  { key: "anderes", label: "Etwas anderes", ideas: () => [] },
];

function EngpassDialog({ week, missing, calls }: { week: TerminlageWeek; missing: number; calls: number }) {
  const [bottleneck, setBottleneck] = useState<string | null>(week.bottleneck);
  const [chosen, setChosen] = useState<string[]>(week.measures);
  const current = BOTTLENECKS.find((b) => b.label === bottleneck);
  const ideas = current?.ideas(missing, calls) ?? [];
  const toggle = (idea: string) => setChosen((c) => (c.includes(idea) ? c.filter((x) => x !== idea) : c.length < 4 ? [...c, idea] : c));

  return (
    <ActionForm action={saveEngpass}>
      <input type="hidden" name="week_start" value={week.weekStart} />
      <input type="hidden" name="engpass" value={bottleneck ?? ""} />
      {chosen.map((m) => (
        <input key={m} type="hidden" name="massnahme" value={m} />
      ))}

      <p className="text-sm font-semibold text-sky-500">Schritt 1</p>
      <p className="font-display mt-1 text-2xl text-navy-800">Was glaubst du: Wo ist gerade dein Engpass?</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {BOTTLENECKS.map((b) => (
          <button
            key={b.key}
            type="button"
            aria-pressed={bottleneck === b.label}
            onClick={() => setBottleneck(b.label)}
            className={clsx(
              "rounded-full px-4 py-2.5 text-[15px] font-medium transition-all duration-300 active:scale-95",
              bottleneck === b.label ? "bg-navy-800 text-white" : "bg-sand-200 text-ink hover:bg-sand-300",
            )}
          >
            {b.label}
          </button>
        ))}
      </div>

      {bottleneck && (
        <div className="mt-8 animate-rise">
          <p className="text-sm font-semibold text-sky-500">Schritt 2</p>
          <p className="font-display mt-1 text-2xl text-navy-800">Was nimmst du dir konkret vor?</p>
          <p className="mt-1 text-sm text-muted">
            Tippe an, was zu dir passt, oder schreib etwas Eigenes. Jeder Schritt landet als Aufgabe in deiner Liste.
          </p>
          <div className="mt-4 space-y-2">
            {[...new Set([...ideas, ...chosen])].map((idea) => {
              const on = chosen.includes(idea);
              return (
                <button
                  key={idea}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(idea)}
                  className={clsx(
                    "flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-[15px] transition-all duration-300",
                    on ? "bg-sky-100 text-navy-800" : "bg-sand-100 text-ink hover:bg-sand-200",
                  )}
                >
                  <span className={clsx("flex size-6 shrink-0 items-center justify-center rounded-full border-2", on ? "border-sky-500 bg-sky-500 text-white" : "border-sand-500 text-transparent")}>
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                  {idea}
                </button>
              );
            })}
            <Input name="massnahme" maxLength={200} placeholder="Eigener Schritt (optional)" />
          </div>
          <div className="mt-5">
            <Textarea name="note" rows={2} placeholder="Was fällt dir dazu noch auf? (optional, bleibt privat)" />
          </div>
        </div>
      )}

      <FormActions>
        <SubmitButton>Nächste Schritte festhalten</SubmitButton>
      </FormActions>
    </ActionForm>
  );
}

/** Terminlage auf der Startseite: Ziel und Ist für die Woche, sofortige Rückmeldung. */
export function TerminlagePanel({ data, goalTitle }: { data: Terminlage; goalTitle: string | null }) {
  const [index, setIndex] = useState<0 | 1>(data.defaultIndex);
  const [booked, setBooked] = useState<[number | null, number | null]>([data.weeks[0].booked, data.weeks[1].booked]);
  const [targets, setTargets] = useState<[number | null, number | null]>([data.weeks[0].ownTarget, data.weeks[1].ownTarget]);
  const [editTarget, setEditTarget] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const week = data.weeks[index];
  const target = targets[index] ?? week.suggested;
  const ist = booked[index];
  const value = ist ?? 0;
  const ratio = target ? value / target : 0;
  const missing = target ? Math.max(0, target - value) : 0;
  const calls = Math.ceil(missing / data.contactRate);

  const persist = (nextBooked: number | null, nextTarget: number | null) => {
    if (timer.current) clearTimeout(timer.current);
    const weekStart = week.weekStart;
    timer.current = setTimeout(() => void saveTerminlage(weekStart, nextBooked, nextTarget), 500);
  };
  const change = (next: number) => {
    const v = Math.max(0, Math.min(200, next));
    setBooked((b) => (index === 0 ? [v, b[1]] : [b[0], v]));
    persist(v, targets[index]);
  };
  const changeTarget = (next: number | null) => {
    setTargets((t) => (index === 0 ? [next, t[1]] : [t[0], next]));
    persist(ist, next);
  };

  let state: "leer" | "ziel" | "laeuft" | "fast" | "hinten" = "hinten";
  if (!target) state = "ziel";
  else if (ist === null) state = "leer";
  else if (ratio >= 1) state = "laeuft";
  else if (ratio >= 0.75 || missing <= 1) state = "fast";

  return (
    <div className="rounded-[1.75rem] bg-navy-950/35 p-6 text-white ring-1 ring-white/20 backdrop-blur-2xl backdrop-saturate-150 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold whitespace-nowrap">Terminlage</p>
        <div className="flex rounded-full bg-black/20 p-0.5 text-xs font-medium" role="tablist" aria-label="Woche">
          {data.weeks.map((w, i) => (
            <button
              key={w.weekStart}
              type="button"
              role="tab"
              aria-selected={index === i}
              onClick={() => {
                setIndex(i as 0 | 1);
                setEditTarget(false);
              }}
              className={clsx("rounded-full px-3 py-1.5 whitespace-nowrap transition-all duration-300", index === i ? "bg-white text-navy-800" : "text-white/75 hover:text-white")}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs text-white/65">Termine stehen · KW {week.kw}</p>
          <p className="tabular mt-1 flex items-baseline gap-2">
            <span className="text-6xl leading-none font-semibold tracking-tight">{ist === null ? "–" : value}</span>
            {target ? <span className="text-xl font-medium text-white/65">von {target}</span> : null}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => change(value - 1)}
            disabled={value === 0}
            aria-label="Ein Termin weniger"
            className="flex size-12 items-center justify-center rounded-full bg-white/15 transition-all duration-200 hover:bg-white/25 active:scale-90 disabled:opacity-30"
          >
            <Minus className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => change(value + 1)}
            aria-label="Ein Termin mehr"
            className="flex size-12 items-center justify-center rounded-full bg-lime-500 text-navy-800 transition-all duration-200 hover:bg-lime-300 active:scale-90"
          >
            <Plus className="size-5" />
          </button>
        </div>
      </div>

      <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, ratio) * 100)} aria-label="Terminlage">
        <div
          className={clsx("h-full rounded-full transition-all duration-700 ease-(--ease-out-expo)", state === "laeuft" ? "bg-lime-500" : "bg-white")}
          style={{ width: `${Math.min(1, ratio) * 100}%` }}
        />
      </div>

      {/* Rückmeldung */}
      <div className="mt-5 min-h-[5.5rem]">
        {state === "ziel" && (
          <p className="text-[15px] leading-relaxed text-white/85">
            Für {week.monthName} gibt es noch kein Terminziel. Lege dein Monatsziel fest – dann siehst du hier jede Woche, was nötig ist.
          </p>
        )}
        {state === "leer" && (
          <p className="text-[15px] leading-relaxed text-white/85">
            Wie viele Termine stehen schon? Für dein Monatsziel brauchst du {week.label === "Diese Woche" ? "diese" : "kommende"} Woche{" "}
            <span className="font-semibold text-white">{target} Termine</span>.
          </p>
        )}
        {state === "laeuft" && (
          <p className="flex items-start gap-2 text-[15px] leading-relaxed">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-lime-500" />
            <span>
              <span className="font-semibold">Läuft. Deine Woche steht.</span>{" "}
              {goalTitle ? `Damit kommst du „${goalTitle}“ wieder ein Stück näher.` : "Du bist auf Kurs für dein Monatsziel."}
            </span>
          </p>
        )}
        {state === "fast" && (
          <p className="text-[15px] leading-relaxed text-white/90">
            <span className="font-semibold text-white">Fast geschafft.</span> Noch {missing} {missing === 1 ? "Termin" : "Termine"} – bei deiner Quote sind das etwa {calls} Anrufe.
          </p>
        )}
        {state === "hinten" && (
          <>
            <p className="text-[15px] leading-relaxed text-white/90">
              <span className="font-semibold text-white">Du bist gerade nicht auf Kurs:</span> Es fehlen {missing} Termine. Bei deiner Quote wären das etwa {calls} Anrufe.
            </p>
            <div className="mt-3">
              {week.measures.length ? (
                <p className="flex items-start gap-2 text-sm text-white/80">
                  <Check className="mt-0.5 size-4 shrink-0 text-lime-500" />
                  Deine nächsten Schritte stehen in deinen Aufgaben: {week.measures[0]}
                  {week.measures.length > 1 ? ` (+${week.measures.length - 1})` : ""}
                </p>
              ) : null}
              <div className="mt-3">
                <Modal
                  key={week.weekStart}
                  trigger={
                    <>
                      {week.measures.length ? "Schritte anpassen" : "Wo ist gerade dein Engpass?"} <ArrowRight className="size-4" />
                    </>
                  }
                  title="Zurück auf Kurs"
                  description={`${week.label}: ${value} von ${target} Terminen. Du kennst deine Woche am besten – was würde jetzt am meisten helfen?`}
                  variant="accent"
                  size="sm"
                  wide
                >
                  <EngpassDialog week={week} missing={missing} calls={calls} />
                </Modal>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-white/15 pt-4 text-xs text-white/65">
        <span>
          {week.monthTarget > 0 ? (
            <>
              {week.monthName}: <span className="tabular font-semibold text-white">{week.monthDone - week.weekDone + (ist ?? week.weekDone)}</span> von {week.monthTarget} Terminen
            </>
          ) : (
            <a href="/planung" className="underline underline-offset-2 hover:text-white">
              Monatsziel festlegen
            </a>
          )}
        </span>
        {editTarget ? (
          <label className="flex items-center gap-2">
            Mein Wochenziel
            <input
              type="number"
              min={0}
              max={200}
              autoFocus
              defaultValue={target ?? ""}
              onBlur={(e) => {
                const n = e.target.value === "" ? null : Math.max(0, Math.min(200, Math.round(Number(e.target.value))));
                changeTarget(n !== null && n === week.suggested ? null : n);
                setEditTarget(false);
              }}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              className="tabular w-16 rounded-lg bg-white/15 px-2 py-1 text-right text-sm text-white outline-none focus:ring-2 focus:ring-white/50"
            />
          </label>
        ) : (
          <button type="button" onClick={() => setEditTarget(true)} className="flex items-center gap-1 hover:text-white">
            <Pencil className="size-3" /> Ziel anpassen
          </button>
        )}
      </div>
    </div>
  );
}
