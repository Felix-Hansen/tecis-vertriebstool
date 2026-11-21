"use client";

import { useState } from "react";
import { ArrowRight, Info, Plus, User } from "lucide-react";
import clsx from "clsx";
import { compact, eur, firstName, num, promille } from "@/lib/format";
import { buildSlots, income, partnersFor, targetLines, type StructArea, type StructTarget } from "@/lib/structure";

type Position = { name: string; rate: number };

/** Kopf eines Organigramms: die Person in ihrer (heutigen oder künftigen) Position. */
function Root({ title, position, dark }: { title: string; position: Position; dark?: boolean }) {
  return (
    <div className="flex flex-col items-center">
      <p className="text-xs font-semibold text-sky-500">{title}</p>
      <div className={clsx("mt-2 flex items-center gap-3 rounded-full py-2 pr-5 pl-2", dark ? "bg-navy-800 text-white" : "bg-sand-200 text-navy-800")}>
        <span className={clsx("flex size-9 items-center justify-center rounded-full", dark ? "bg-lime-500 text-navy-800" : "bg-navy-800 text-white")}>
          <User className="size-4" />
        </span>
        <span className="leading-tight">
          <span className="block text-[15px] font-semibold">{position.name}</span>
          <span className={clsx("block text-xs", dark ? "text-white/70" : "text-muted")}>Provisionssatz {promille(position.rate)}</span>
        </span>
      </div>
      {/* Verbindung zu den Bereichen */}
      <span className="h-4 w-px bg-sand-500" aria-hidden />
      <span className="h-px w-[86%] bg-sand-500" aria-hidden />
    </div>
  );
}

function Bar({ value, tone }: { value: number; tone: "navy" | "sky" | "lime" | "good" }) {
  const color = { navy: "bg-navy-800", sky: "bg-sky-500", lime: "bg-lime-500", good: "bg-good" }[tone];
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-sand-300">
      <div className={clsx("grow-x h-full rounded-full", color)} style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

/**
 * Ist- und Soll-Organigramm für die nächste Position, verknüpft mit der Marge.
 * Links: wie das Team heute aufgestellt ist. Rechts: eine Struktur, die die Anforderungen erfüllt –
 * mit dem, was noch fehlt. Darunter: was dieselbe Arbeit in der höheren Position bedeutet.
 */
export function StructurePlanner({
  areas,
  current,
  target,
  months,
  defaultPartnerMonthly,
  defaultPartnerRate,
  partnerLevels,
}: {
  areas: StructArea[];
  current: Position;
  target: StructTarget;
  months: number;
  defaultPartnerMonthly: number;
  defaultPartnerRate: number;
  partnerLevels: { name: string; rate: number }[];
}) {
  const [perPartner, setPerPartner] = useState(defaultPartnerMonthly);
  const [partnerRate, setPartnerRate] = useState(defaultPartnerRate);

  const slots = buildSlots(areas, target);
  const required = target.reqTeam ?? 0;
  const countedTotal = areas.reduce((s, a) => s + a.counted, 0);
  const missingTotal = Math.max(0, required - countedTotal);
  const partnersTotal = partnersFor(missingTotal, months, perPartner);

  const own = areas.find((a) => a.own);
  const ownMonthly = (own?.volume ?? 0) / months;
  const lineList = areas.filter((a) => !a.own);
  const linesMonthly = lineList.map((a) => ({ volume: a.volume / months, rate: a.rate }));
  const teamMonthly = ownMonthly + linesMonthly.reduce((s, l) => s + l.volume, 0);

  const now = income(current.rate, ownMonthly, linesMonthly);
  const same = income(target.rate, ownMonthly, linesMonthly);
  const goal = targetLines(slots, months, partnerRate);
  const withStructure = slots.length ? income(target.rate, goal.ownMonthly, goal.lines) : same;
  const step = target.rate - current.rate;

  const cols = (n: number) =>
    n <= 2 ? "grid-cols-2" : n === 3 ? "grid-cols-3" : n === 4 ? "grid-cols-2 sm:grid-cols-4" : n === 5 ? "grid-cols-2 sm:grid-cols-5" : "grid-cols-2 sm:grid-cols-4";
  const sortedAreas = [...areas].sort((a, b) => Number(b.own) - Number(a.own) || b.volume - a.volume);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {/* ------------------------------- Ist ------------------------------- */}
        <section className="tile animate-fly-left rounded-(--radius-card) bg-surface p-5">
          <Root title="Ist · so ist dein Team heute aufgestellt" position={current} />
          <ul className={clsx("mt-0 grid gap-2", cols(sortedAreas.length))}>
            {sortedAreas.map((a) => {
              const marginRate = Math.max(0, current.rate - a.rate);
              return (
                <li key={a.key} className="flex min-w-0 flex-col items-center">
                  <span className="h-3 w-px bg-sand-500" aria-hidden />
                  <div className="tile tile-sm w-full min-w-0 rounded-2xl bg-sand-100 p-3">
                    <p className="truncate text-sm font-semibold text-navy-800" title={a.label}>
                      {sortedAreas.length >= 4 ? (a.own ? "Eigenes" : firstName(a.label)) : a.label}
                    </p>
                    <p className="truncate text-xs text-muted">{a.own ? `dein Satz ${promille(current.rate)}` : `${a.levelName ?? "Partner"} · ${promille(a.rate)}`}</p>
                    <p className="tabular mt-2 text-xl leading-none font-semibold text-navy-800">{compact(a.volume)}</p>
                    <p className="mt-1 text-[11px] leading-snug text-muted">
                      {a.counted < a.volume - 1 ? <span className="text-warn">{compact(a.counted)} gewertet</span> : "voll gewertet"}
                    </p>
                    <p className="mt-2 border-t border-sand-300 pt-2 text-[11px] leading-snug text-ink">
                      {a.own ? (
                        <>≈ {eur((a.volume / months / 1000) * current.rate)} / Monat</>
                      ) : (
                        <>
                          Marge <span className="font-semibold">{promille(marginRate)}</span> ≈ {eur((a.volume / months / 1000) * marginRate)}
                        </>
                      )}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-center text-xs text-muted">
            {compact(countedTotal)} gewertetes Teamvolumen in {months} {months === 1 ? "Monat" : "Monaten"}
          </p>
        </section>

        {/* ------------------------------- Soll ------------------------------ */}
        <section className="tile animate-fly-right rounded-(--radius-card) bg-surface p-5 [animation-delay:120ms]">
          <Root title={`Soll · so reicht es für ${target.name}`} position={{ name: target.name, rate: target.rate }} dark />
          {slots.length ? (
            <>
              <ul className={clsx("mt-0 grid gap-2", cols(slots.length))}>
                {slots.map((slot) => {
                  const done = slot.missing <= 0;
                  const partners = partnersFor(slot.missing, months, perPartner);
                  const names = slot.areas.map((a) => a.label);
                  return (
                    <li key={slot.key} className="flex min-w-0 flex-col items-center">
                      <span className="h-3 w-px bg-sand-500" aria-hidden />
                      <div className={clsx("tile tile-sm w-full min-w-0 rounded-2xl p-3", done ? "bg-good-soft" : "border border-dashed border-sand-500 bg-sand-100")}>
                        <p className="truncate text-sm font-semibold text-navy-800">{slot.label}</p>
                        <p className="truncate text-xs text-muted" title={names.join(", ")}>
                          {slot.hint} · {names.length ? names.join(", ") : "noch offen"}
                        </p>
                        <p className="tabular mt-2 text-xl leading-none font-semibold text-navy-800">{compact(slot.target)}</p>
                        <div className="mt-1.5">
                          <Bar value={slot.target ? slot.counted / slot.target : 0} tone={done ? "good" : "sky"} />
                        </div>
                        <p className={clsx("mt-2 border-t pt-2 text-[11px] leading-snug", done ? "border-good/20 font-semibold text-good" : "border-sand-300 text-ink")}>
                          {done ? (
                            "erfüllt"
                          ) : (
                            <>
                              fehlt <span className="font-semibold">{compact(slot.missing)}</span>
                              {slot.areas.length === 1 && slot.areas[0]!.own ? " eigenes Volumen" : ` ≈ ${partners} Partner`}
                            </>
                          )}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-center text-xs text-muted">
                {missingTotal > 0 ? (
                  <>
                    Es fehlen <span className="font-semibold text-navy-800">{compact(missingTotal)}</span> von {compact(required)} – das sind etwa{" "}
                    <span className="font-semibold text-navy-800">
                      {partnersTotal} {partnersTotal === 1 ? "zusätzlicher Partner" : "zusätzliche Partner"}
                    </span>{" "}
                    in der Breite.
                  </>
                ) : (
                  <span className="font-semibold text-good">Die Volumen-Struktur für {target.name} steht.</span>
                )}
              </p>
            </>
          ) : (
            <p className="mt-4 text-center text-sm leading-relaxed text-muted">
              Für {target.name} zählt dein eigenes Volumen
              {target.reqOwn ? ` (${compact(target.reqOwn)} im Bewertungszeitraum)` : ""} – eine Teamstruktur ist dafür nicht erforderlich.
            </p>
          )}
        </section>
      </div>

      {/* --------------------------- Was ändert sich? --------------------------- */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
        <section className="tile animate-rise rounded-(--radius-card) bg-navy-800 p-5 text-white [animation-delay:240ms]">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="font-display text-xl">Was ändert die Position?</h2>
            <p className="text-xs text-white/60">pro Monat · Rechenbeispiel, keine Zusage</p>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { label: `Heute · ${current.name}`, sub: `${promille(current.rate)} auf dein Volumen`, value: now, base: null as number | null, highlight: false },
              { label: `Gleiches Volumen · ${target.name}`, sub: `+${promille(step)} auf ${compact(teamMonthly)} Teamvolumen`, value: same, base: now.total, highlight: false },
              { label: `Mit Ziel-Struktur · ${target.name}`, sub: "wenn jedes Feld rechts gefüllt ist", value: withStructure, base: now.total, highlight: true },
            ].map((s, i) => (
              <div key={s.label} className={clsx("rounded-2xl p-4", s.highlight ? "bg-lime-500 text-navy-800" : "bg-white/10")}>
                <p className="flex items-center gap-1.5 text-xs font-semibold">
                  {i > 0 && <ArrowRight className="size-3.5" />} {s.label}
                </p>
                <p className="tabular mt-2 text-3xl leading-none font-semibold tracking-tight">≈ {eur(s.value.total)}</p>
                <p className={clsx("mt-1 text-xs", s.highlight ? "text-navy-800/75" : "text-white/65")}>
                  {s.base !== null ? `+${eur(s.value.total - s.base)} · ` : ""}
                  {s.sub}
                </p>
                <dl className={clsx("mt-3 space-y-1 border-t pt-2 text-xs", s.highlight ? "border-navy-800/20" : "border-white/15 text-white/80")}>
                  <div className="flex justify-between gap-2">
                    <dt>Eigenes Geschäft</dt>
                    <dd className="tabular">{eur(s.value.own)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt>Marge aus dem Team</dt>
                    <dd className="tabular font-semibold">{eur(s.value.margin)}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        </section>

        <section className="tile animate-rise rounded-(--radius-card) bg-surface p-5 [animation-delay:360ms]">
          <h2 className="font-display flex items-center gap-2 text-xl text-navy-800">
            <Plus className="size-5 text-sky-500" /> Partnerwachstum
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">Deine Annahmen für neue Partner. Ändere sie, und beide Rechnungen passen sich an.</p>
          <label className="mt-3 block">
            <span className="flex justify-between text-xs font-medium text-ink">
              Volumen je neuem Partner im Monat <span className="tabular font-semibold text-navy-800">{num(perPartner)}</span>
            </span>
            <input type="range" min={10000} max={150000} step={5000} value={perPartner} onChange={(e) => setPerPartner(Number(e.target.value))} className="mt-2 w-full accent-sky-500" />
          </label>
          <label className="mt-3 block">
            <span className="text-xs font-medium text-ink">Position der neuen Partner</span>
            <select value={partnerRate} onChange={(e) => setPartnerRate(Number(e.target.value))} className="mt-1.5 w-full rounded-xl border border-sand-300 bg-surface px-3 py-2 text-sm">
              {partnerLevels.map((l) => (
                <option key={l.name} value={l.rate}>
                  {l.name} · Marge {promille(Math.max(0, target.rate - l.rate))}
                </option>
              ))}
            </select>
          </label>
        </section>
      </div>

      <p className="flex items-start gap-2 text-xs leading-relaxed text-faint">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        Unverbindliche Beispielrechnung auf Basis des abgerechneten Volumens der letzten {months} Monate, vor Provisionshaftungseinbehalt, Stornierungen und
        Steuern. Die Soll-Struktur ist ein Beispiel, das die Bereichsregel erfüllt; Qualitätskriterien und Sonderregeln sind nicht eingerechnet. Maßgeblich
        sind der Vertriebspartnervertrag und die tatsächliche Abrechnung.
      </p>
    </div>
  );
}
