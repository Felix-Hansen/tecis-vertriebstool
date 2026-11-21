import { ArrowRight, Check, Flag, Info, Target } from "lucide-react";
import { ActionForm, FormActions, Modal, SubmitButton } from "@/components/forms";
import { CountUp, Reveal } from "@/components/motion";
import { Badge, Card, Field, Input, LinkButton, PageHeader, Progress, Ring, SectionTitle, Select, Tabs } from "@/components/ui";
import { getSession } from "@/lib/auth";
import {
  commissionExample,
  evaluate,
  levelMap,
  nextStep,
  pathTo,
  reachableLevels,
  TRACK_LABEL,
  type Level,
} from "@/lib/career";
import { getConfig, getSettledVolumes, getTeam } from "@/lib/data";
import { addMonths, formatDate, monthLabel, monthsBetween, monthStart, todayISO } from "@/lib/dates";
import { compact, eur, num, pct, promille } from "@/lib/format";
import { funnelSteps, planBackward, resolveFunnel } from "@/lib/funnel";
import { saveCareerPlan } from "./actions";
import { CareerMap } from "./career-map";

export const metadata = { title: "Mein Weg" };

type View = "weg" | "stufe" | "monat" | "beispiel";

export default async function KarrierePage({ searchParams }: { searchParams: Promise<{ ansicht?: string }> }) {
  const { ansicht } = await searchParams;
  const view: View = ansicht === "stufe" || ansicht === "monat" || ansicht === "beispiel" ? ansicht : "weg";
  const { supabase, userId, profile } = await getSession();
  const today = todayISO();
  const [config, team, volumes, planRes, milestonesRes] = await Promise.all([
    getConfig(),
    getTeam(),
    getSettledVolumes(),
    supabase.from("career_plans").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("career_milestones").select("*").eq("user_id", userId),
  ]);
  const levels = config.levels;
  const byId = levelMap(levels);
  const current = profile.career_level_id ? byId.get(profile.career_level_id) : undefined;
  const plan = planRes.data;
  const target = plan?.target_level_id ? byId.get(plan.target_level_id) : undefined;
  const path = pathTo(levels, profile.career_level_id, plan?.target_level_id ?? null);
  const step = nextStep(levels, profile, plan?.target_level_id);
  const ev = step ? evaluate({ person: profile, target: step, levels, tree: team.tree, volumes: volumes.index, today }) : null;

  // erreichte Stufen = Vorgängerkette der aktuellen Stufe
  const doneIds = new Set<string>();
  for (let l = current?.predecessor_id ? byId.get(current.predecessor_id) : undefined; l; l = l.predecessor_id ? byId.get(l.predecessor_id) : undefined) {
    doneIds.add(l.id);
  }
  const reachable = reachableLevels(levels, profile.career_level_id);
  const milestones = new Map((milestonesRes.data ?? []).map((m) => [m.level_id, m]));

  // Rückwärtsrechnung auf den Monat
  const windowMonths = step?.period === "rolling_6m" ? 6 : null;
  const monthlyOwnNeed = ev?.reqOwn && windowMonths ? ev.reqOwn / windowMonths : null;
  const monthlyTeamNeed = ev?.reqTeam && windowMonths ? ev.reqTeam / windowMonths : null;
  const monthsInWindow = ev?.windowStart ? Math.max(1, monthsBetween(ev.windowStart, monthStart(today)) + 1) : 6;
  const ownAvg = ev ? ev.ownVolume / monthsInWindow : 0;
  const funnel = resolveFunnel(config.org.default_funnel, profile.funnel);
  const steps = funnelSteps(config.activityTypes);
  const suggestedOwn = Math.round(Math.max(monthlyOwnNeed ?? 0, ownAvg) / 5000) * 5000;
  const backward = planBackward(suggestedOwn, funnel, steps);

  // Rechenbeispiel Einkommen (unverbindlich)
  const lines = (team.tree.get(userId) ?? []).map((direct) => {
    const area = ev?.areas.find((a) => a.key === direct.id);
    const rate = Number((direct.career_level_id ? byId.get(direct.career_level_id)?.provision_rate : 0) ?? 0);
    return { volume: (area?.volume ?? 0) / monthsInWindow, rate };
  });
  const nowExample = current ? commissionExample({ rate: Number(current.provision_rate), ownMonthlyVolume: ownAvg, lines }) : null;
  const nextExample = step ? commissionExample({ rate: Number(step.provision_rate), ownMonthlyVolume: ownAvg, lines }) : null;
  const income = plan?.target_monthly_income ? Number(plan.target_monthly_income) : null;
  const incomeLevel = target ?? step;
  const volumeForIncome = income && incomeLevel ? (income / Number(incomeLevel.provision_rate)) * 1000 : null;

  const planForm = (
    <ActionForm action={saveCareerPlan}>
      <div className="grid gap-4">
        <Field label="Wohin möchtest du dich entwickeln?">
          <Select name="target_level_id" defaultValue={plan?.target_level_id ?? step?.id ?? ""} required>
            {(["berater", "fuehrung", "profi"] as const).map((track) => {
              const options = reachable.filter((l) => (track === "berater" ? l.track === "berater" || l.track === "qualifikation" : l.track === track));
              if (!options.length) return null;
              return (
                <optgroup key={track} label={track === "berater" ? "Berater" : TRACK_LABEL[track]}>
                  {options.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} · {promille(l.provision_rate)}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </Select>
        </Field>
        <Field label="Bis wann?" hint="Die Zwischenstufen werden gleichmäßig bis zu diesem Monat verteilt. Du kannst das jederzeit anpassen.">
          <Input name="target_date" type="month" required defaultValue={(plan?.target_date ?? addMonths(today, 12)).slice(0, 7)} min={addMonths(today, 1).slice(0, 7)} />
        </Field>
        <Field
          label="Welches monatliche Einkommen strebst du an? (optional)"
          hint="Dient nur deiner eigenen Orientierung für ein Rechenbeispiel."
        >
          <Input name="target_monthly_income" inputMode="decimal" defaultValue={plan?.target_monthly_income ?? ""} placeholder="z. B. 5.000" />
        </Field>
      </div>
      <FormActions>
        <SubmitButton>Ziel speichern</SubmitButton>
      </FormActions>
    </ActionForm>
  );

  return (
    <div className="space-y-6">
      <div>
        <PageHeader
          eyebrow="Vom Ziel zum nächsten Schritt"
          title="Mein Weg"
          lead={
            target
              ? `Von ${current?.name ?? "heute"} zu ${target.name}${plan?.target_date ? ` bis ${monthLabel(plan.target_date)}` : ""}.`
              : "Lege fest, wohin du dich entwickeln möchtest. Daraus entsteht dein Plan – Stufe für Stufe."
          }
          actions={
            <Modal
              trigger={
                <>
                  <Target className="size-4" /> {target ? "Ziel anpassen" : "Ziel festlegen"}
                </>
              }
              title="Mein Entwicklungsziel"
              description="Du entscheidest über Ziel und Tempo. Der Plan passt sich an."
            >
              {planForm}
            </Modal>
          }
        />

        <Tabs
          active={view}
          items={[
            { key: "weg", label: "Mein Weg", href: "/karriere" },
            { key: "stufe", label: "Nächste Stufe", href: "/karriere?ansicht=stufe" },
            { key: "monat", label: "Mein Monat", href: "/karriere?ansicht=monat" },
            { key: "beispiel", label: "Rechenbeispiel", href: "/karriere?ansicht=beispiel" },
          ]}
        />

        <Card className={view === "weg" ? "hidden animate-rise md:block [animation-delay:120ms]" : "hidden"}>
          <CareerMap
            levels={levels}
            currentId={profile.career_level_id}
            doneIds={doneIds}
            pathIds={new Set(path.map((l) => l.id))}
            targetId={target?.id ?? null}
          />
        </Card>
      </div>

      {/* Nächster Meilenstein */}
      {view === "stufe" && step && ev && (
        <section>
          <Reveal>
            <SectionTitle hint={ev.windowStart ? `Bewertungszeitraum seit ${monthLabel(ev.windowStart)} · abgerechnetes Netto-Volumen` : undefined}>
              Nächster Meilenstein: {step.name}
            </SectionTitle>
          </Reveal>

          {ev.special ? (
            <Card>
              <p className="flex items-start gap-3 leading-relaxed text-muted">
                <Info className="mt-0.5 size-5 shrink-0 text-sky-500" />
                {step.notes ?? "Für diese Stufe gelten Sonderkriterien, die sich nicht automatisch auswerten lassen."}
              </p>
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
              <Reveal>
                <Card tone="navy" className="flex h-full flex-col items-center justify-center gap-6 text-center">
                  <Ring value={ev.overallPct} size={168} stroke={13} onNavy>
                    <CountUp value={Math.round(ev.overallPct * 100)} suffix=" %" className="text-5xl font-semibold" />
                    <span className="mt-1 text-sm text-white/60">erreicht</span>
                  </Ring>
                  <div>
                    <p className="text-2xl font-semibold tracking-tight">{step.name}</p>
                    <p className="mt-1 text-white/70">
                      {promille(step.provision_rate)} Provisionssatz
                      {current ? ` · heute ${promille(current.provision_rate)}` : ""}
                    </p>
                  </div>
                  {step.qualification && <p className="max-w-xs text-sm leading-relaxed text-white/60">Voraussetzung: {step.qualification}</p>}
                </Card>
              </Reveal>

              <Reveal delay={90}>
                <Card className="h-full space-y-8">
                  {ev.reqOwn !== null && (
                    <div>
                      <div className="mb-3 flex items-end justify-between gap-4">
                        <div>
                          <p className="text-sm text-muted">Netto-Eigenvolumen</p>
                          <p className="tabular text-3xl font-semibold tracking-tight text-navy-800">
                            <CountUp value={ev.ownVolume} />
                            <span className="text-lg font-medium text-muted"> / {num(ev.reqOwn)}</span>
                          </p>
                        </div>
                        <Badge tone={(ev.ownPct ?? 0) >= 1 ? "good" : "neutral"}>
                          {(ev.ownPct ?? 0) >= 1 ? "erfüllt" : `noch ${compact(ev.reqOwn - ev.ownVolume)}`}
                        </Badge>
                      </div>
                      <Progress value={ev.ownPct ?? 0} tone="navy" size="lg" label="Eigenvolumen" />
                    </div>
                  )}

                  {ev.reqTeam !== null && (
                    <div>
                      <div className="mb-3 flex items-end justify-between gap-4">
                        <div>
                          <p className="text-sm text-muted">Netto-Teamvolumen{ev.capped ? " (gewertet)" : ""}</p>
                          <p className="tabular text-3xl font-semibold tracking-tight text-navy-800">
                            <CountUp value={ev.teamVolumeCounted} />
                            <span className="text-lg font-medium text-muted"> / {num(ev.reqTeam)}</span>
                          </p>
                        </div>
                        <Badge tone={(ev.teamPct ?? 0) >= 1 ? "good" : "neutral"}>
                          {(ev.teamPct ?? 0) >= 1 ? "erfüllt" : `noch ${compact(ev.reqTeam - ev.teamVolumeCounted)}`}
                        </Badge>
                      </div>
                      <Progress value={ev.teamPct ?? 0} tone="sky" size="lg" label="Teamvolumen" />

                      <div className="mt-7">
                        <p className="mb-3 text-sm font-medium text-ink">
                          So setzt sich dein Teamvolumen zusammen
                          {step.area_caps?.length ? ` · ${step.area_caps.join("/")}-Regel` : ""}
                        </p>
                        <ul className="space-y-3">
                          {ev.areas.map((area, i) => (
                            <li key={area.key}>
                              <div className="mb-1.5 flex justify-between gap-3 text-sm">
                                <span className="truncate text-ink">
                                  {area.label}
                                  {area.profi && <span className="text-muted"> · Profiberater</span>}
                                </span>
                                <span className="tabular shrink-0 text-muted">
                                  {area.counted < area.volume - 1 ? (
                                    <>
                                      <span className="text-warn">{compact(area.counted)} gewertet</span> von {compact(area.volume)}
                                    </>
                                  ) : (
                                    compact(area.volume)
                                  )}
                                </span>
                              </div>
                              <Progress value={ev.reqTeam ? area.counted / ev.reqTeam : 0} tone={area.kind === "own" ? "navy" : "sky"} size="sm" delay={200 + i * 80} label={area.label} />
                            </li>
                          ))}
                        </ul>
                        {step.area_caps?.length ? (
                          <p className="mt-4 flex items-start gap-2 text-sm leading-relaxed text-muted">
                            <Info className="mt-0.5 size-4 shrink-0 text-sky-500" />
                            Der stärkste Bereich zählt mit höchstens {step.area_caps[0]} % des Sollwerts
                            {step.area_caps[1] ? `, die zwei stärksten zusammen mit höchstens ${step.area_caps[1]} %` : ""}
                            {step.area_caps[2] ? `, die drei stärksten mit höchstens ${step.area_caps[2]} %` : ""}. Wachstum in
                            der Breite bringt dich hier weiter als ein einzelner starker Bereich.
                          </p>
                        ) : null}
                      </div>
                    </div>
                  )}
                  {step.quality_max_pct !== null && (
                    <p className="flex items-start gap-2 border-t border-line pt-5 text-sm leading-relaxed text-muted">
                      <Info className="mt-0.5 size-4 shrink-0 text-sky-500" />
                      Zusätzlich gilt ein Qualitätskriterium (Beförderungsquote höchstens {num(Number(step.quality_max_pct))} %). Es
                      wird hier noch nicht ausgewertet.
                    </p>
                  )}
                </Card>
              </Reveal>
            </div>
          )}
        </section>
      )}

      {/* Was heißt das für meinen Monat? */}
      {view === "monat" && step && ev && !ev.special && (
        <section>
          <Reveal>
            <SectionTitle hint="Aus dem Ziel zurückgerechnet – mit deinen persönlichen Quoten. Du entscheidest, was du übernimmst.">
              Was heißt das für deinen Monat?
            </SectionTitle>
          </Reveal>
          <div className="grid gap-4 lg:grid-cols-3">
            <Reveal>
              <Card className="h-full">
                <p className="text-sm text-muted">Eigenvolumen pro Monat</p>
                <p className="tabular mt-2 text-4xl font-semibold tracking-tight text-navy-800">
                  <CountUp value={suggestedOwn} />
                </p>
                <p className="mt-3 text-[15px] leading-relaxed text-muted">
                  {monthlyOwnNeed
                    ? `Für ${step.name} brauchst du im rollierenden Zeitraum im Schnitt ${num(monthlyOwnNeed)} pro Monat.`
                    : "Dein bisheriger Schnitt – eine gute Basis für dein Monatsziel."}{" "}
                  Zuletzt lagst du bei {num(ownAvg)}.
                </p>
              </Card>
            </Reveal>
            <Reveal delay={90}>
              <Card className="h-full">
                <p className="text-sm text-muted">Das bedeutet an Gesprächen</p>
                <ul className="mt-4 space-y-3">
                  {backward.steps.map((s) => (
                    <li key={s.key} className="flex items-baseline justify-between gap-3">
                      <span className="text-[15px] text-ink">{s.name}</span>
                      <span className="tabular text-2xl font-semibold text-navy-800">{s.count}</span>
                    </li>
                  ))}
                  <li className="flex items-baseline justify-between gap-3 border-t border-line pt-3">
                    <span className="text-[15px] text-ink">Abschlüsse</span>
                    <span className="tabular text-2xl font-semibold text-navy-800">{backward.deals}</span>
                  </li>
                </ul>
                <p className="mt-4 text-sm text-muted">Basis: Ø {num(funnel.avg_volume)} Volumen je Abschluss.</p>
              </Card>
            </Reveal>
            <Reveal delay={180}>
              <Card tone="lime" className="flex h-full flex-col justify-between">
                <div>
                  <p className="text-sm font-medium">Dein nächster Schritt</p>
                  <p className="mt-3 font-display text-3xl leading-[1.12]">
                    {monthlyTeamNeed
                      ? `Dein Team braucht zusammen etwa ${compact(monthlyTeamNeed)} pro Monat.`
                      : "Übernimm die Zahlen in deinen Monatsplan."}
                  </p>
                </div>
                <div className="mt-8">
                  <LinkButton href={`/planung?vorschlag=${suggestedOwn}`} variant="navy">
                    Monat planen <ArrowRight className="size-4" />
                  </LinkButton>
                </div>
              </Card>
            </Reveal>
          </div>
        </section>
      )}

      {/* Meilensteine (auf kleinen Bildschirmen ersetzt die Liste die Karte) */}
      {(view === "monat" || view === "weg") && path.length > 0 && (
        <section className={view === "weg" ? "md:hidden" : undefined}>
          <Reveal>
            <SectionTitle hint="Dein geplanter Weg bis zum Ziel.">Meilensteine</SectionTitle>
          </Reveal>
          <Reveal>
            <Card>
              <ol className="relative space-y-8 before:absolute before:top-2 before:bottom-2 before:left-[15px] before:w-0.5 before:bg-sand-300">
                <li className="relative flex gap-5">
                  <span className="z-10 flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-800 text-white">
                    <Check className="size-4" />
                  </span>
                  <div>
                    <p className="text-lg font-semibold text-navy-800">{current?.name ?? "Start"}</p>
                    <p className="text-sm text-muted">Hier stehst du heute · seit {formatDate(profile.level_since)}</p>
                  </div>
                </li>
                {path.map((level: Level, i) => {
                  const isNext = i === 0;
                  const isTarget = i === path.length - 1;
                  const m = milestones.get(level.id);
                  return (
                    <li key={level.id} className="relative flex gap-5">
                      <span
                        className={`z-10 flex size-8 shrink-0 items-center justify-center rounded-full ${
                          isTarget ? "bg-lime-500 text-navy-800" : isNext ? "bg-sky-500 text-white" : "bg-surface text-muted ring-2 ring-sand-300"
                        }`}
                      >
                        {isTarget ? <Flag className="size-4" /> : <span className="text-xs font-semibold">{i + 1}</span>}
                      </span>
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <p className="text-lg font-semibold text-navy-800">{level.name}</p>
                          {isNext && ev && !ev.special && <Badge tone="sky">{pct(ev.overallPct)} erreicht</Badge>}
                          {isTarget && <Badge tone="lime">Dein Ziel</Badge>}
                        </div>
                        <p className="text-sm text-muted">
                          {m?.planned_date ? `geplant ${monthLabel(m.planned_date)} · ` : ""}
                          {promille(level.provision_rate)}
                          {level.req_team_volume ? ` · Teamvolumen ${compact(Number(level.req_team_volume))}` : ""}
                          {level.req_own_volume ? ` · Eigenvolumen ${compact(Number(level.req_own_volume))}` : ""}
                        </p>
                        {level.notes && <p className="mt-1 text-sm leading-relaxed text-faint">{level.notes}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </Card>
          </Reveal>
        </section>
      )}

      {/* Rechenbeispiel */}
      {view === "beispiel" && current && step && nowExample && nextExample && (
        <section>
          <Reveal>
            <SectionTitle hint="Auf Basis deines Volumens der letzten Monate. Ein Rechenbeispiel, keine Zusage.">
              Was verändert die nächste Stufe?
            </SectionTitle>
          </Reveal>
          <div className="grid gap-4 md:grid-cols-2">
            {[
              { label: `Heute als ${current.name}`, level: current, ex: nowExample, tone: "surface" as const },
              { label: `Als ${step.name}`, level: step, ex: nextExample, tone: "navy" as const },
            ].map((item, i) => (
              <Reveal key={item.label} delay={i * 90}>
                <Card tone={item.tone} className="h-full">
                  <p className={item.tone === "navy" ? "text-sm text-white/70" : "text-sm text-muted"}>{item.label}</p>
                  <p className="tabular mt-2 text-5xl font-semibold tracking-tight">
                    <CountUp value={item.ex.total} prefix="≈ " suffix=" €" />
                  </p>
                  <dl className={`mt-5 space-y-2 text-[15px] ${item.tone === "navy" ? "text-white/70" : "text-muted"}`}>
                    <div className="flex justify-between gap-4">
                      <dt>Eigenes Volumen {num(ownAvg)} × {promille(item.level.provision_rate)}</dt>
                      <dd className="tabular">{eur(item.ex.own)}</dd>
                    </div>
                    {lines.length > 0 && (
                      <div className="flex justify-between gap-4">
                        <dt>Differenzprovision aus dem Team</dt>
                        <dd className="tabular">{eur(item.ex.difference)}</dd>
                      </div>
                    )}
                  </dl>
                </Card>
              </Reveal>
            ))}
          </div>
          {volumeForIncome && incomeLevel && income && (
            <Reveal>
              <p className="mt-5 text-[15px] leading-relaxed text-muted">
                Dein Wunsch von {eur(income)} im Monat entspräche als {incomeLevel.name} allein aus eigenem Geschäft etwa{" "}
                <span className="tabular font-medium text-ink">{num(volumeForIncome)}</span> Netto-Volumen pro Monat.
              </p>
            </Reveal>
          )}
          <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-faint">
            <Info className="mt-0.5 size-4 shrink-0" />
            Unverbindliche Beispielrechnung pro Monat vor Provisionshaftungseinbehalt, Stornierungen und Steuern. Maßgeblich
            sind allein der Vertriebspartnervertrag und die tatsächliche Abrechnung. Vergangene Ergebnisse sind keine Garantie
            für künftige Einkommen.
          </p>
        </section>
      )}
    </div>
  );
}
