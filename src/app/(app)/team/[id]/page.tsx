import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Eye, Lock } from "lucide-react";
import { GoalIcon, goalCategory } from "@/components/goal-art";
import { CountUp, Reveal } from "@/components/motion";
import { Avatar, Badge, Card, courseStatus, Progress, Ring, SectionTitle } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { formatDate, monthLabel, weekLabel, weekStart } from "@/lib/dates";
import { compact, firstName, num, promille } from "@/lib/format";
import { readTargets } from "@/lib/funnel";
import { activityFor, getWeekActivity, getWeekPlans } from "@/lib/overview";
import { getTeamOverview } from "@/lib/team";

export const metadata = { title: "Teammitglied" };

const CHECKIN_LABEL: Record<string, string> = { start: "Start in die Woche", mitte: "Zwischenstand", abschluss: "Wochenabschluss" };
const ANSWER_LABEL: Record<string, string> = {
  ziel: "Wichtigstes Ziel",
  termine: "Termine",
  hindernis: "Mögliches Hindernis",
  ursache: "Einschätzung",
  gut: "Hat gut funktioniert",
  schwierig: "Hat nicht funktioniert",
  veraendern: "Möchte verändern",
};

/** Lesende Sicht auf eine Person aus der eigenen Downline. Bearbeiten kann nur die Person selbst. */
export default async function TeamMemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getSession();
  const overview = await getTeamOverview();
  const row = overview.rows.find((r) => r.profile.id === id);
  // Nur Personen aus meiner Downline – alles andere existiert für mich nicht.
  if (!row || row.depth === 0) notFound();

  const { today, month, expected, config } = overview;
  const week = weekStart(today);
  const [weekPlans, weekActivity, goalsRes, checkinsRes] = await Promise.all([
    getWeekPlans(week),
    getWeekActivity(week),
    supabase.from("vision_goals").select("*").eq("user_id", id).order("is_north_star", { ascending: false }),
    supabase.from("checkins").select("*").eq("user_id", id).order("week_start", { ascending: false }).limit(4),
  ]);
  const weekPlan = weekPlans.find((p) => p.user_id === id);
  const targets = readTargets(weekPlan?.targets);
  const actuals = activityFor(weekActivity, id);
  const types = config.activityTypes.filter((t) => (targets[t.key] ?? 0) > 0 || (actuals[t.key] ?? 0) > 0);
  const status = row.hasMonthPlan ? courseStatus(row.monthRatio, expected) : { tone: "neutral" as const, label: "Kein Monatsplan" };
  const ev = row.evaluation;
  const name = firstName(row.profile.full_name);
  const goals = goalsRes.data ?? [];
  const checkins = checkinsRes.data ?? [];

  return (
    <div className="space-y-14 lg:space-y-20">
      <div>
        <Link href="/team" className="mb-8 inline-flex items-center gap-1 text-[15px] text-sky-500 hover:underline">
          <ChevronLeft className="size-4" /> Team
        </Link>
        <header className="flex animate-rise flex-col gap-6 sm:flex-row sm:items-center">
          <Avatar name={row.profile.full_name} size="lg" />
          <div className="flex-1">
            <h1 className="font-display text-5xl leading-[1.04] text-navy-800 sm:text-6xl">{row.profile.full_name}</h1>
            <p className="mt-2 text-lg font-medium text-muted">
              {row.level?.name ?? "Ohne Stufe"} · {row.level ? promille(row.level.provision_rate) : ""} · dabei seit {formatDate(row.profile.start_date)}
            </p>
          </div>
          <Badge tone="neutral" className="self-start sm:self-center">
            <Eye className="size-3.5" /> Lesende Ansicht
          </Badge>
        </header>
      </div>

      <section className="grid gap-4 lg:grid-cols-2">
        <Reveal>
          <Card tone="navy" className="h-full">
            <div className="flex items-start justify-between gap-4">
              <p className="text-sm text-white/70">{monthLabel(month)} · gemeldet</p>
              <Badge tone={status.tone === "good" ? "lime" : "onNavy"}>{status.label}</Badge>
            </div>
            <p className="tabular mt-2 text-6xl font-semibold tracking-tight">
              <CountUp value={row.reported} />
            </p>
            <p className="mt-2 text-white/70">von {num(row.target)} geplant</p>
            <div className="mt-7">
              <Progress value={row.monthRatio} marker={expected} tone="lime" size="lg" onNavy label="Monatsziel" />
            </div>
            <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-6">
              <div>
                <dt className="text-sm text-white/60">Eingereicht</dt>
                <dd className="tabular mt-1 text-xl font-semibold">{compact(row.submitted)}</dd>
              </div>
              <div>
                <dt className="text-sm text-white/60">Abgerechnet</dt>
                <dd className="tabular mt-1 text-xl font-semibold">{compact(row.settled)}</dd>
              </div>
              <div>
                <dt className="text-sm text-white/60">Wartet auf Abr.</dt>
                <dd className="tabular mt-1 text-xl font-semibold">{compact(row.pipelineSubmitted)}</dd>
              </div>
            </dl>
          </Card>
        </Reveal>

        <Reveal delay={90}>
          <Card className="h-full">
            <SectionTitle>Nächste Stufe</SectionTitle>
            {ev && !ev.special ? (
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                <Ring value={ev.overallPct} size={140} stroke={12} tone="sky">
                  <CountUp value={Math.round(ev.overallPct * 100)} suffix=" %" className="text-3xl font-semibold text-navy-800" />
                </Ring>
                <div className="flex-1">
                  <p className="text-3xl font-semibold tracking-tight text-navy-800">{ev.target.name}</p>
                  <dl className="mt-4 space-y-3 text-sm">
                    {ev.reqTeam !== null && (
                      <div>
                        <div className="mb-1.5 flex justify-between">
                          <dt className="text-muted">Teamvolumen</dt>
                          <dd className="tabular text-ink">
                            {compact(ev.teamVolumeCounted)} / {compact(ev.reqTeam)}
                          </dd>
                        </div>
                        <Progress value={ev.teamPct ?? 0} tone="sky" size="sm" label="Teamvolumen" />
                      </div>
                    )}
                    {ev.reqOwn !== null && (
                      <div>
                        <div className="mb-1.5 flex justify-between">
                          <dt className="text-muted">Eigenvolumen</dt>
                          <dd className="tabular text-ink">
                            {compact(ev.ownVolume)} / {compact(ev.reqOwn)}
                          </dd>
                        </div>
                        <Progress value={ev.ownPct ?? 0} tone="navy" size="sm" label="Eigenvolumen" />
                      </div>
                    )}
                  </dl>
                </div>
              </div>
            ) : (
              <p className="text-muted">{ev?.target.name ? `${ev.target.name}: Sonderkriterien.` : "Noch kein Ziel hinterlegt."}</p>
            )}
          </Card>
        </Reveal>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Reveal>
          <Card className="h-full">
            <SectionTitle hint={weekLabel(week)}>Diese Woche</SectionTitle>
            {types.length ? (
              <ul className="space-y-5">
                {types.map((t, i) => {
                  const goal = targets[t.key] ?? 0;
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
                      <Progress value={goal ? actual / goal : 0} tone={goal && actual >= goal ? "good" : "sky"} delay={120 + i * 70} label={t.name} />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-muted">{name} hat für diese Woche noch nichts geplant oder eingetragen.</p>
            )}
            {weekPlan?.focus && (
              <p className="mt-6 rounded-2xl bg-sand-100 px-4 py-3 text-sm text-ink">
                <span className="font-medium">Fokus:</span> {weekPlan.focus}
              </p>
            )}
          </Card>
        </Reveal>

        <Reveal delay={90}>
          <Card className="h-full">
            <SectionTitle hint={`Was ${name} mit dir geteilt hat.`}>Vision</SectionTitle>
            {goals.length ? (
              <ul className="space-y-4">
                {goals.map((g) => (
                  <li key={g.id} className="rounded-2xl bg-sand-100 p-4">
                    <p className="flex items-center gap-2 text-xs font-medium text-sky-500">
                      <GoalIcon category={g.category} className="size-3.5" /> {goalCategory(g.category).label}
                      {g.is_north_star && " · Leitstern"}
                    </p>
                    <p className="mt-1.5 text-xl font-semibold tracking-tight text-navy-800">{g.title}</p>
                    {g.meaning && <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{g.meaning}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-start gap-3 leading-relaxed text-muted">
                <Lock className="mt-0.5 size-5 shrink-0 text-faint" />
                {name} hat keine Ziele mit dir geteilt. Persönliche Ziele bleiben privat, bis jemand sie selbst freigibt.
              </p>
            )}
          </Card>
        </Reveal>
      </section>

      <section>
        <Reveal>
          <SectionTitle hint="Nur Reflexionen, die ausdrücklich geteilt wurden.">Geteilte Reflexionen</SectionTitle>
        </Reveal>
        {checkins.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {checkins.map((c, i) => {
              const answers = (c.answers ?? {}) as Record<string, string | string[]>;
              return (
                <Reveal key={c.id} delay={i * 80}>
                  <Card className="h-full">
                    <p className="text-sm text-muted">{weekLabel(c.week_start)}</p>
                    <p className="mt-1 text-xl font-semibold tracking-tight text-navy-800">{CHECKIN_LABEL[c.kind]}</p>
                    <dl className="mt-4 space-y-3 text-[15px]">
                      {Object.entries(answers)
                        .filter(([, v]) => typeof v === "string")
                        .map(([k, v]) => (
                          <div key={k}>
                            <dt className="text-sm text-muted">{ANSWER_LABEL[k] ?? k}</dt>
                            <dd className="leading-relaxed text-ink">{v as string}</dd>
                          </div>
                        ))}
                      {Array.isArray(answers.massnahmen) && (
                        <div>
                          <dt className="text-sm text-muted">Maßnahmen</dt>
                          <dd className="leading-relaxed text-ink">{answers.massnahmen.join(" · ")}</dd>
                        </div>
                      )}
                    </dl>
                  </Card>
                </Reveal>
              );
            })}
          </div>
        ) : (
          <Card>
            <p className="text-muted">Keine geteilten Reflexionen. Ein guter Anlass, im nächsten Gespräch danach zu fragen.</p>
          </Card>
        )}
      </section>
    </div>
  );
}
