import Link from "next/link";
import { ChevronLeft, ChevronRight, Wand2 } from "lucide-react";
import { CountUp, Reveal } from "@/components/motion";
import { Badge, Button, Card, courseStatus, PageHeader, Progress, SectionTitle, Tabs } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { getConfig } from "@/lib/data";
import {
  addDays,
  addMonths,
  isoWeekday,
  monthLabel,
  monthProgress,
  monthStart,
  todayISO,
  weekLabel,
  weekStart,
} from "@/lib/dates";
import { num, pct } from "@/lib/format";
import { funnelSteps, readTargets, resolveFunnel } from "@/lib/funnel";
import { activityFor, getMonthActivity, getMonthFigures, getMonthPlans, getWeekActivity, getWeekPlans } from "@/lib/overview";
import { deriveWeekPlan } from "./actions";
import { CheckinCard, type CheckinKind } from "./checkin";
import { ActivityCounters, MonthPlanForm, WeekPlanForm } from "./plan-forms";

export const metadata = { title: "Planung" };

type Search = { ansicht?: string; m?: string; w?: string; vorschlag?: string };

export default async function PlanungPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const view = params.ansicht === "woche" ? "woche" : "monat";
  const { supabase, userId, profile } = await getSession();
  const config = await getConfig();
  const today = todayISO();
  const types = config.activityTypes.filter((t) => t.is_active);
  const funnel = resolveFunnel(config.org.default_funnel, profile.funnel);

  const header = (
    <>
      <PageHeader
        eyebrow="Vom Ziel in den Kalender"
        title="Planung"
        lead="Dein Monat gibt die Richtung vor, deine Woche macht daraus Termine."
      />
      <Tabs
        active={view}
        items={[
          { key: "monat", label: "Monat", href: "/planung" },
          { key: "woche", label: "Woche", href: "/planung?ansicht=woche" },
        ]}
      />
    </>
  );

  /* --------------------------------- Monat --------------------------------- */
  if (view === "monat") {
    const month = /^\d{4}-\d{2}$/.test(params.m ?? "") ? `${params.m}-01` : monthStart(today);
    const isCurrent = month === monthStart(today);
    const [figures, monthActivity, plans] = await Promise.all([
      getMonthFigures(userId, month),
      getMonthActivity(month),
      getMonthPlans(month),
    ]);
    const plan = plans.find((p) => p.user_id === userId);
    const actuals = activityFor(monthActivity, userId);
    const suggestion = Number(params.vorschlag) > 0 ? Math.round(Number(params.vorschlag)) : 0;
    const expected = isCurrent ? monthProgress(today) : month < today ? 1 : 0;
    const ratio = figures.target > 0 ? figures.reported / figures.target : 0;
    const status = courseStatus(ratio, expected);
    const steps = funnelSteps(types);

    return (
      <div>
        {header}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="flex items-center gap-1">
            <Link href={`/planung?m=${addMonths(month, -1).slice(0, 7)}`} aria-label="Vorheriger Monat" className="flex size-10 items-center justify-center rounded-full text-muted hover:bg-sand-200 hover:text-ink">
              <ChevronLeft className="size-5" />
            </Link>
            <h2 className="font-display min-w-40 text-center text-2xl text-navy-800 sm:min-w-48 sm:text-3xl">{monthLabel(month)}</h2>
            <Link href={`/planung?m=${addMonths(month, 1).slice(0, 7)}`} aria-label="Nächster Monat" className="flex size-10 items-center justify-center rounded-full text-muted hover:bg-sand-200 hover:text-ink">
              <ChevronRight className="size-5" />
            </Link>
          </div>
          <Badge tone={figures.planConfirmed ? "good" : figures.hasPlan ? "warn" : "neutral"}>
            {figures.planConfirmed ? "Plan bestätigt" : figures.hasPlan ? "Entwurf" : "Noch kein Plan"}
          </Badge>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
          <Reveal>
            <Card className="h-full">
              <SectionTitle hint="Rechne vom Ziel zurück – und passe an, was sich für dich richtig anfühlt.">Mein Plan</SectionTitle>
              {suggestion > 0 && !plan && (
                <p className="mb-5 rounded-2xl bg-sky-100 px-4 py-3 text-sm text-navy-800">
                  Vorschlag aus „Mein Weg“ übernommen: {num(suggestion)} Volumen. Prüfe ihn und bestätige, wenn er passt.
                </p>
              )}
              <MonthPlanForm
                key={month}
                month={month.slice(0, 7)}
                types={types}
                funnel={funnel}
                initialVolume={plan ? Number(plan.target_volume) : suggestion}
                initialTargets={readTargets(plan?.targets)}
                note={plan?.note ?? ""}
                confirmed={figures.planConfirmed}
              />
            </Card>
          </Reveal>

          <div className="space-y-4">
            <Reveal delay={90}>
              <Card tone="navy">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm text-white/70">Wo stehe ich?</p>
                    <p className="tabular mt-2 text-6xl font-semibold tracking-tight">
                      <CountUp value={Math.round(Math.min(ratio, 9.99) * 100)} suffix=" %" />
                    </p>
                    <p className="mt-2 text-white/70">
                      {figures.target > 0
                        ? `${num(figures.reported)} von ${num(figures.target)} gemeldet`
                        : "Lege links dein Monatsziel fest."}
                    </p>
                  </div>
                  {figures.target > 0 && <Badge tone={status.tone === "good" ? "lime" : "onNavy"}>{status.label}</Badge>}
                </div>
                <div className="mt-7">
                  <Progress value={ratio} marker={isCurrent ? expected : undefined} tone="lime" size="lg" onNavy label="Monatsziel" />
                  {isCurrent && figures.target > 0 && (
                    <p className="mt-3 text-sm text-white/60">
                      Der Strich zeigt, wo du heute stehen solltest ({pct(expected)} des Monats sind vorbei).
                    </p>
                  )}
                </div>
                <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-white/15 pt-6 sm:grid-cols-4">
                  {[
                    ["Geplant", figures.planned],
                    ["Gemeldet", figures.reported],
                    ["Eingereicht", figures.submitted],
                    ["Abgerechnet", figures.settled],
                  ].map(([label, value]) => (
                    <div key={label as string}>
                      <dt className="text-sm text-white/60">{label}</dt>
                      <dd className="tabular mt-1 text-xl font-semibold">{num(value as number)}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
            </Reveal>

            <Reveal delay={160}>
              <Card>
                <SectionTitle hint="Deine Gespräche in diesem Monat">Soll und Ist</SectionTitle>
                <ul className="space-y-5">
                  {types
                    .filter((t) => (figures.targets[t.key] ?? 0) > 0 || (actuals[t.key] ?? 0) > 0)
                    .map((t, i) => {
                      const goal = figures.targets[t.key] ?? 0;
                      const actual = actuals[t.key] ?? 0;
                      return (
                        <li key={t.key}>
                          <div className="mb-2 flex items-baseline justify-between text-[15px]">
                            <span className="font-medium text-ink">{t.name}</span>
                            <span className="tabular text-muted">
                              <span className="text-lg font-semibold text-navy-800">{actual}</span>
                              {goal ? ` / ${goal}` : ""}
                            </span>
                          </div>
                          <Progress value={goal ? actual / goal : 0} marker={isCurrent && goal ? expected : undefined} tone={goal && actual >= goal ? "good" : "sky"} delay={120 + i * 70} label={t.name} />
                        </li>
                      );
                    })}
                </ul>
                <p className="mt-6 border-t border-line pt-5 text-sm leading-relaxed text-muted">
                  Deine Quoten:{" "}
                  {steps.map((s, i) => (
                    <span key={s.key}>
                      {i > 0 && " · "}
                      {s.name} {pct(Number(funnel.rates[s.key] ?? 0.5))}
                    </span>
                  ))}{" "}
                  · Ø {num(funnel.avg_volume)} je Abschluss.{" "}
                  <Link href="/profil" className="text-sky-500 hover:underline">
                    Anpassen
                  </Link>
                </p>
              </Card>
            </Reveal>
          </div>
        </div>
      </div>
    );
  }

  /* --------------------------------- Woche --------------------------------- */
  const week = /^\d{4}-\d{2}-\d{2}$/.test(params.w ?? "") ? weekStart(params.w!) : weekStart(today);
  const isCurrentWeek = week === weekStart(today);
  const isFuture = week > today;
  const [weekPlans, weekActivity, checkinsRes] = await Promise.all([
    getWeekPlans(week),
    getWeekActivity(week),
    supabase.from("checkins").select("*").eq("user_id", userId).eq("week_start", week),
  ]);
  const plan = weekPlans.find((p) => p.user_id === userId);
  const targets = readTargets(plan?.targets);
  const actuals = activityFor(weekActivity, userId);
  const checkins = new Map((checkinsRes.data ?? []).map((c) => [c.kind, c]));
  // Buchungstag: heute in der laufenden Woche, sonst der Freitag der gewählten Woche
  const bookingDate = isCurrentWeek ? today : addDays(week, 4);

  const totalTarget = types.reduce((s, t) => s + (targets[t.key] ?? 0), 0);
  const totalActual = types.reduce((s, t) => s + Math.min(actuals[t.key] ?? 0, targets[t.key] ?? 0), 0);
  const weekRatio = totalTarget ? totalActual / totalTarget : 0;
  const weakest = types
    .filter((t) => (targets[t.key] ?? 0) > 0)
    .map((t) => ({ name: t.name, ratio: (actuals[t.key] ?? 0) / targets[t.key]! }))
    .sort((a, b) => a.ratio - b.ratio)[0];
  const observation = totalTarget
    ? `Du hast aktuell ${pct(weekRatio)} deiner Wochenziele erreicht.${
        weakest && weakest.ratio < 0.99 ? ` Bei „${weakest.name}“ liegst du noch unter deinem geplanten Wert.` : " Stark – du liegst überall im Plan."
      }`
    : undefined;
  const weekday = isoWeekday(today);
  const suggestedKind: CheckinKind | null = !isCurrentWeek ? null : weekday <= 2 ? "start" : weekday <= 4 ? "mitte" : "abschluss";

  return (
    <div>
      {header}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex items-center gap-1">
          <Link href={`/planung?ansicht=woche&w=${addDays(week, -7)}`} aria-label="Vorherige Woche" className="flex size-10 items-center justify-center rounded-full text-muted hover:bg-sand-200 hover:text-ink">
            <ChevronLeft className="size-5" />
          </Link>
          <h2 className="font-display text-center text-lg text-navy-800 sm:min-w-56 sm:text-2xl">{weekLabel(week)}</h2>
          <Link href={`/planung?ansicht=woche&w=${addDays(week, 7)}`} aria-label="Nächste Woche" className="flex size-10 items-center justify-center rounded-full text-muted hover:bg-sand-200 hover:text-ink">
            <ChevronRight className="size-5" />
          </Link>
        </div>
        <Badge tone={plan?.status === "bestaetigt" ? "good" : plan ? "warn" : "neutral"}>
          {plan?.status === "bestaetigt" ? "Woche bestätigt" : plan ? "Entwurf" : "Noch kein Plan"}
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Reveal>
          <Card className="h-full">
            <SectionTitle hint={isFuture ? "Diese Woche liegt noch vor dir." : "Ein Tipp pro Gespräch – so bleibt dein Stand aktuell."}>
              Meine Aktivitäten
            </SectionTitle>
            <ActivityCounters
              key={week}
              date={bookingDate}
              readOnly={isFuture}
              rows={types.map((t) => ({ id: t.id, key: t.key, name: t.name, target: targets[t.key] ?? 0, actual: actuals[t.key] ?? 0 }))}
            />
          </Card>
        </Reveal>

        <Reveal delay={90}>
          <Card className="h-full">
            <SectionTitle
              hint="Abgeleitet aus deinem Monat – du bestätigst oder passt an."
              action={
                <form action={deriveWeekPlan}>
                  <input type="hidden" name="week_start" value={week} />
                  <Button variant="secondary" size="sm" type="submit">
                    <Wand2 className="size-4" /> Aus Monat ableiten
                  </Button>
                </form>
              }
            >
              Wochenziele
            </SectionTitle>
            <WeekPlanForm
              key={`${week}-${plan?.updated_at ?? "neu"}`}
              weekStart={week}
              types={types}
              initialVolume={Number(plan?.target_volume ?? 0)}
              initialTargets={targets}
              focus={plan?.focus ?? ""}
              confirmed={plan?.status === "bestaetigt"}
            />
          </Card>
        </Reveal>
      </div>

      <section className="mt-16 lg:mt-24">
        <Reveal>
          <SectionTitle hint="Montag planen, Mittwoch prüfen, Freitag abschließen. Du findest deine Lösungen selbst – die Fragen helfen dabei.">
            Mein Wochenrhythmus
          </SectionTitle>
        </Reveal>
        <div className="grid gap-4 md:grid-cols-3">
          {(["start", "mitte", "abschluss"] as const).map((kind, i) => (
            <Reveal key={kind} delay={i * 90}>
              <CheckinCard
                kind={kind}
                weekStart={week}
                existing={checkins.get(kind)}
                observation={kind === "start" ? undefined : observation}
                suggested={suggestedKind === kind}
                readOnly={isFuture}
              />
            </Reveal>
          ))}
        </div>
      </section>
    </div>
  );
}
