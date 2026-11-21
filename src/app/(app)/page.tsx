import Link from "next/link";
import { ArrowRight, CalendarCheck, ChevronRight, MessageCircleQuestion, Plus, Sparkles, Star } from "lucide-react";
import { Modal } from "@/components/forms";
import { GoalArt } from "@/components/goal-art";
import { CountUp, Reveal } from "@/components/motion";
import { Badge, Card, courseStatus, LinkButton, Progress, SectionTitle, type BadgeTone } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { evaluate, levelMap, nextStep, pathTo } from "@/lib/career";
import { getConfig, getReportedVolumes, getReportedWeek, getSettledVolumes, getTeam, sumFor } from "@/lib/data";
import { formatDate, formatDayLong, isoWeekday, monthLabel, monthProgress, monthStart, todayISO, weekStart } from "@/lib/dates";
import { clamp01, compact, firstName, num } from "@/lib/format";
import { readTargets } from "@/lib/funnel";
import { withImages } from "@/lib/goal-images";
import { activityFor, getMonthFigures, getMonthPlans, getWeekActivity, getWeekPlans } from "@/lib/overview";
import { ReportSaleForm } from "./vorgaenge/deal-forms";

export const metadata = { title: "Heute" };

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("de-DE", { hour: "numeric", hour12: false, timeZone: "Europe/Berlin" }).format(new Date()));
  if (hour < 11) return "Guten Morgen";
  if (hour < 18) return "Hallo";
  return "Guten Abend";
}

/** Der Wochenrhythmus: Montag planen, Mittwoch prüfen, Freitag abschließen. */
function rhythm(weekday: number, hasWeekPlan: boolean) {
  if (!hasWeekPlan) return { title: "Plane deine Woche", text: "Fünf Minuten, die den Unterschied machen: Was nimmst du dir für diese Woche vor?", cta: "Woche planen" };
  if (weekday <= 2) return { title: "Start in die Woche", text: "Stimmen deine Wochenziele noch? Wirf einen Blick auf deine Termine.", cta: "Wochenplan ansehen" };
  if (weekday <= 4) return { title: "Zwischenstand", text: "Halbzeit. Was würde dir bis Freitag am meisten helfen?", cta: "Kurz reflektieren" };
  return { title: "Wochenabschluss", text: "Was hat diese Woche gut funktioniert? Halte es fest, solange es frisch ist.", cta: "Woche abschließen" };
}

/** Eine Zeile der Zielerreichung: von groß nach klein, immer gleich aufgebaut. */
function Meter({
  scope,
  title,
  ratio,
  detail,
  marker,
  status,
  size,
  tone,
  href,
}: {
  scope: string;
  title: string;
  ratio: number;
  detail: string;
  marker?: number;
  status?: { tone: BadgeTone; label: string };
  size: "lg" | "md" | "sm";
  tone: "navy" | "sky" | "lime";
  href: string;
}) {
  return (
    <Link href={href} className="card-hover group block rounded-(--radius-card) bg-surface p-6 sm:p-9">
      <div className="flex items-end justify-between gap-6">
        <div className="min-w-0">
          <p className="flex items-center gap-3 text-sm font-semibold text-sky-500">
            {scope}
            {status && <Badge tone={status.tone}>{status.label}</Badge>}
          </p>
          <p
            className={`font-display mt-2 text-navy-800 ${size === "lg" ? "text-3xl sm:text-5xl" : size === "md" ? "text-2xl sm:text-4xl" : "text-2xl sm:text-3xl"}`}
          >
            {title}
          </p>
        </div>
        <p
          className={`tabular shrink-0 font-semibold tracking-tight text-navy-800 ${size === "lg" ? "text-5xl sm:text-7xl" : size === "md" ? "text-4xl sm:text-6xl" : "text-4xl sm:text-5xl"}`}
        >
          <CountUp value={Math.round(clamp01(ratio) * 100)} suffix=" %" />
        </p>
      </div>
      <div className="mt-6">
        <Progress value={ratio} marker={marker} tone={tone} size={size === "sm" ? "md" : "lg"} label={title} />
      </div>
      <p className="mt-4 flex items-center justify-between gap-4 text-[15px] text-muted">
        <span>{detail}</span>
        <ChevronRight className="size-5 shrink-0 text-faint transition-transform duration-300 group-hover:translate-x-1 group-hover:text-sky-500" />
      </p>
    </Link>
  );
}

export default async function DashboardPage() {
  const { supabase, userId, profile } = await getSession();
  const today = todayISO();
  const month = monthStart(today);
  const week = weekStart(today);

  const [config, team, volumes, figures, weekPlans, weekActivity, weekReported, northStar, plan, tasks] = await Promise.all([
    getConfig(),
    getTeam(),
    getSettledVolumes(),
    getMonthFigures(userId, month),
    getWeekPlans(week),
    getWeekActivity(week),
    getReportedWeek(week),
    supabase.from("vision_goals").select("*").eq("user_id", userId).eq("is_north_star", true).maybeSingle(),
    supabase.from("career_plans").select("*").eq("user_id", userId).maybeSingle(),
    supabase
      .from("tasks")
      .select("id, title, due_date, priority")
      .eq("user_id", userId)
      .neq("status", "erledigt")
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(4),
  ]);

  const levels = config.levels;
  const byId = levelMap(levels);
  const level = profile.career_level_id ? byId.get(profile.career_level_id) : undefined;
  const target = plan.data?.target_level_id ? byId.get(plan.data.target_level_id) : undefined;
  const path = pathTo(levels, profile.career_level_id, plan.data?.target_level_id ?? null);
  const step = nextStep(levels, profile, plan.data?.target_level_id);
  const ev = step ? evaluate({ person: profile, target: step, levels, tree: team.tree, volumes: volumes.index, today }) : null;
  const star = northStar.data ? (await withImages(supabase, [northStar.data]))[0]! : null;

  // Großes Ziel: Fortschritt auf dem Weg zur Zielposition (bei mehreren Stufen anteilig)
  const stepsTotal = Math.max(1, path.length);
  const bigRatio = ev && !ev.special ? ev.overallPct / stepsTotal : 0;
  const bigTarget = target ?? step;

  // Monat und Woche: erreicht ist, was gemeldet wurde
  const expected = monthProgress(today);
  const monthRatio = figures.target > 0 ? figures.reported / figures.target : 0;
  const weekPlan = weekPlans.find((w) => w.user_id === userId);
  const weekTargets = readTargets(weekPlan?.targets);
  const weekActuals = activityFor(weekActivity, userId);
  const weekTargetVolume = Number(weekPlan?.target_volume ?? 0);
  const weekVolume = weekReported.get(userId) ?? 0;
  const weekTypes = config.activityTypes.filter((t) => t.is_active && (weekTargets[t.key] ?? 0) > 0).slice(0, 4);
  const talksGoal = weekTypes.reduce((s, t) => s + (weekTargets[t.key] ?? 0), 0);
  const talksDone = weekTypes.reduce((s, t) => s + Math.min(weekActuals[t.key] ?? 0, weekTargets[t.key] ?? 0), 0);
  const weekRatio = weekTargetVolume > 0 ? weekVolume / weekTargetVolume : talksGoal ? talksDone / talksGoal : 0;
  const weekExpected = Math.min(1, isoWeekday(today) / 5);
  const nudge = rhythm(isoWeekday(today), Boolean(weekPlan));

  // Team-Blick für Führungskräfte
  const teamIds = new Set(team.members.map((m) => m.id));
  const hasTeam = team.downline.length > 0;
  const teamReported = hasTeam ? sumFor(await getReportedVolumes(), teamIds, month) : 0;
  const teamTarget = hasTeam
    ? (await getMonthPlans(month)).filter((p) => teamIds.has(p.user_id)).reduce((s, p) => s + Number(p.target_volume), 0)
    : 0;

  return (
    <div className="space-y-20 lg:space-y-32">
      <div className="space-y-10 lg:space-y-14">
        <header className="animate-rise text-center">
          <h1 className="font-display text-5xl leading-[1.03] text-navy-800 sm:text-7xl lg:text-[5.25rem]">
            {greeting()}, {firstName(profile.full_name)}.
          </h1>
          <p className="mt-4 text-xl font-medium text-muted sm:text-2xl">{formatDayLong(today)}</p>
        </header>

        {/* Mein Warum – das Ziel als Bild, darunter die Position, die dorthin führt */}
        <section className="relative animate-rise overflow-hidden rounded-[2rem] bg-navy-800 text-white [animation-delay:120ms]">
          {star && (
            <div className={`absolute inset-y-0 right-0 hidden md:block ${star.image_src ? "w-[62%]" : "w-[46%]"}`}>
              {star.image_src ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={star.image_src} alt="" className="size-full object-cover" />
                  <div className="absolute inset-0 bg-linear-to-r from-navy-800 via-navy-800/60 to-transparent" />
                </>
              ) : (
                <GoalArt seed={star.motif} className="size-full" />
              )}
              {star.image_credit && (
                <span className="absolute right-4 bottom-4 rounded-full bg-black/40 px-2 py-0.5 text-[10px] text-white/90 backdrop-blur">{star.image_credit}</span>
              )}
            </div>
          )}
          {star && (
            <div className="relative h-52 md:hidden">
              {star.image_src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={star.image_src} alt="" className="size-full object-cover" />
              ) : (
                <GoalArt seed={star.motif} className="size-full" />
              )}
            </div>
          )}
          <div className="relative flex max-w-2xl flex-col p-8 sm:p-12 md:min-h-[26rem] lg:min-h-[32rem] lg:p-14">
            <p className="flex items-center gap-2 text-base font-semibold text-lime-500">
              <Sparkles className="size-4 animate-twinkle" /> Mein Warum
            </p>
            {star ? (
              <>
                <h2 className="mt-4 font-display text-5xl leading-[1.04] sm:text-6xl lg:text-7xl">{star.title}</h2>
                {star.meaning && <p className="mt-6 max-w-lg text-xl leading-snug font-medium text-white/75 sm:text-2xl">{star.meaning}</p>}
                <div className="mt-auto pt-10">
                  {bigTarget && (
                    <Link href="/karriere" className="group inline-flex items-center gap-3 rounded-full bg-white/10 py-2 pr-4 pl-2 ring-1 ring-white/15 backdrop-blur transition-colors hover:bg-white/20">
                      <span className="flex size-9 items-center justify-center rounded-full bg-lime-500 text-navy-800">
                        <Star className="size-4 fill-navy-800" />
                      </span>
                      <span className="text-left leading-tight">
                        <span className="block text-xs text-white/60">Dein Weg dorthin</span>
                        <span className="block font-semibold">
                          {bigTarget.name}
                          {plan.data?.target_date ? ` · bis ${monthLabel(plan.data.target_date)}` : ""}
                        </span>
                      </span>
                      <ChevronRight className="size-4 text-white/60 transition-transform duration-300 group-hover:translate-x-1" />
                    </Link>
                  )}
                  {star.target_date && <p className="mt-4 text-sm text-white/60">Mein Ziel bis {formatDate(star.target_date)}</p>}
                </div>
              </>
            ) : (
              <>
                <h2 className="mt-4 font-display text-5xl leading-[1.04] sm:text-6xl">Wofür machst du das alles?</h2>
                <p className="mt-6 max-w-xl text-xl leading-snug font-medium text-white/75">
                  Ein Plan trägt weiter, wenn er zu etwas führt, das dir wirklich wichtig ist. Halte fest, was das für dich
                  ist – am besten mit einem Bild.
                </p>
                <div className="mt-10">
                  <LinkButton href="/vision" variant="accent" size="lg">
                    Meine Vision festhalten <ArrowRight className="size-4" />
                  </LinkButton>
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      {/* Zielerreichung: vom großen Ziel bis zu dieser Woche */}
      <section>
        <Reveal className="mb-10 text-center lg:mb-14">
          <h2 className="font-display text-4xl leading-[1.05] text-navy-800 sm:text-6xl">Dein Kurs.</h2>
          <p className="mx-auto mt-4 max-w-xl text-xl font-medium text-muted sm:text-2xl">
            Vom großen Ziel bis zu dieser Woche. Erreicht ist, was du gemeldet hast.
          </p>
          <div className="mt-8 flex justify-center">
            <Modal
              trigger={
                <>
                  <Plus className="size-4" /> Umsatz melden
                </>
              }
              title="Umsatz melden"
              description="Was du meldest, zählt sofort als erreicht. Einreichung und Abrechnung folgen später."
              size="lg"
              wide
            >
              <ReportSaleForm categories={config.productCategories} today={today} />
            </Modal>
          </div>
        </Reveal>

        <div className="space-y-4">
          <Reveal>
            {bigTarget && ev && !ev.special ? (
              <Meter
                scope={plan.data?.target_date ? `Großes Ziel · bis ${monthLabel(plan.data.target_date)}` : "Großes Ziel"}
                title={bigTarget.name}
                ratio={bigRatio}
                detail={
                  ev.reqTeam !== null
                    ? `${compact(ev.teamVolumeCounted)} von ${compact(ev.reqTeam)} Teamvolumen für ${ev.target.name}${stepsTotal > 1 ? ` · Stufe 1 von ${stepsTotal}` : ""}`
                    : `${compact(ev.ownVolume)} von ${compact(ev.reqOwn ?? 0)} Eigenvolumen für ${ev.target.name}${stepsTotal > 1 ? ` · Stufe 1 von ${stepsTotal}` : ""}`
                }
                size="lg"
                tone="navy"
                href="/karriere"
              />
            ) : (
              <Link href="/karriere" className="card-hover block rounded-(--radius-card) bg-surface p-6 sm:p-9">
                <p className="text-sm font-semibold text-sky-500">Großes Ziel</p>
                <p className="font-display mt-2 text-3xl text-navy-800 sm:text-5xl">Wohin soll dein Weg führen?</p>
                <p className="mt-3 flex items-center gap-1 text-lg text-sky-500">
                  Ziel festlegen <ChevronRight className="size-5" />
                </p>
              </Link>
            )}
          </Reveal>
          <Reveal delay={120}>
            <Meter
              scope={monthLabel(month)}
              title={figures.target > 0 ? `${num(figures.reported)} gemeldet` : "Noch kein Monatsziel"}
              ratio={monthRatio}
              marker={figures.target > 0 ? expected : undefined}
              status={figures.target > 0 ? courseStatus(monthRatio, expected) : undefined}
              detail={
                figures.target > 0
                  ? `Ziel ${num(figures.target)} · noch ${num(Math.max(0, figures.target - figures.reported))}`
                  : "Lege dein Monatsziel fest – am besten aus deinem großen Ziel abgeleitet."
              }
              size="md"
              tone="sky"
              href="/planung"
            />
          </Reveal>
          <Reveal delay={240}>
            <Meter
              scope="Diese Woche"
              title={
                weekTargetVolume > 0 ? `${num(weekVolume)} gemeldet` : talksGoal ? `${talksDone} von ${talksGoal} Gesprächen` : "Noch kein Wochenplan"
              }
              ratio={weekRatio}
              marker={weekPlan ? weekExpected : undefined}
              detail={
                weekTargetVolume > 0
                  ? `Ziel ${num(weekTargetVolume)}${talksGoal ? ` · ${talksDone} von ${talksGoal} Gesprächen geführt` : ""}`
                  : weekPlan
                    ? "Deine Aktivitäten im Verhältnis zum Wochenziel"
                    : "Leite deine Woche mit einem Klick aus dem Monat ab."
              }
              size="sm"
              tone="lime"
              href="/planung?ansicht=woche"
            />
          </Reveal>
        </div>
      </section>

      {/* Diese Woche: Gespräche + Impuls */}
      <section className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <Reveal>
          <Card className="h-full">
            <SectionTitle
              hint={weekPlan ? "Deine Gespräche im Verhältnis zum Wochenziel" : undefined}
              action={
                <Link href="/planung?ansicht=woche" className="flex items-center gap-0.5 text-[15px] whitespace-nowrap text-sky-500 hover:underline">
                  Zur Woche <ChevronRight className="size-4" />
                </Link>
              }
            >
              Deine Gespräche
            </SectionTitle>
            {weekTypes.length ? (
              <ul className="space-y-5">
                {weekTypes.map((t, i) => {
                  const goal = weekTargets[t.key] ?? 0;
                  const actual = weekActuals[t.key] ?? 0;
                  return (
                    <li key={t.key}>
                      <div className="mb-2 flex items-baseline justify-between text-[15px]">
                        <span className="font-medium text-ink">{t.name}</span>
                        <span className="tabular text-muted">
                          <span className="text-lg font-semibold text-navy-800">{actual}</span> / {goal}
                        </span>
                      </div>
                      <Progress value={goal ? actual / goal : 0} tone={actual >= goal ? "good" : "navy"} delay={150 + i * 100} label={t.name} />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="leading-relaxed text-muted">Noch kein Wochenplan. Leite ihn mit einem Klick aus deinem Monatsziel ab.</p>
            )}
            {weekPlan?.focus && (
              <p className="mt-7 rounded-2xl bg-sand-100 px-4 py-3 text-[15px] text-ink">
                <span className="font-semibold">Fokus:</span> {weekPlan.focus}
              </p>
            )}
          </Card>
        </Reveal>

        <Reveal delay={120}>
          <div className="flex h-full flex-col justify-between rounded-(--radius-card) bg-lime-500 p-8 text-navy-800 sm:p-10">
            <div>
              <p className="flex items-center gap-2 text-base font-semibold">
                <MessageCircleQuestion className="size-4" /> {nudge.title}
              </p>
              <p className="mt-4 font-display text-3xl leading-[1.12] sm:text-4xl">{nudge.text}</p>
            </div>
            <div className="mt-10">
              <LinkButton href="/planung?ansicht=woche" variant="navy" size="lg">
                {nudge.cta} <ArrowRight className="size-4" />
              </LinkButton>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Als Nächstes + Team */}
      <section className={`grid gap-4 ${hasTeam ? "lg:grid-cols-2" : ""}`}>
        <Reveal>
          <Card className="h-full">
            <SectionTitle
              action={
                <Link href="/aufgaben" className="flex items-center gap-0.5 text-[15px] whitespace-nowrap text-sky-500 hover:underline">
                  Alle Aufgaben <ChevronRight className="size-4" />
                </Link>
              }
            >
              Als Nächstes
            </SectionTitle>
            {tasks.data?.length ? (
              <ul className="divide-y divide-line">
                {tasks.data.map((t) => {
                  const overdue = t.due_date !== null && t.due_date < today;
                  return (
                    <li key={t.id} className="flex items-center gap-3 py-3.5">
                      <CalendarCheck className={overdue ? "size-5 shrink-0 text-bad" : "size-5 shrink-0 text-faint"} />
                      <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{t.title}</span>
                      <Badge tone={overdue ? "bad" : t.due_date === today ? "warn" : "neutral"}>
                        {overdue ? "überfällig" : t.due_date === today ? "heute" : formatDate(t.due_date)}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="leading-relaxed text-muted">Keine offenen Aufgaben. Gut gemacht.</p>
            )}
          </Card>
        </Reveal>

        {hasTeam && (
          <Reveal delay={120}>
            <Link href="/team" className="card-hover group relative block h-full overflow-hidden rounded-(--radius-card) bg-navy-800 p-8 text-white sm:p-10">
              <GoalArt seed={`team-${userId}`} className="absolute inset-x-0 bottom-0 h-28 w-full" />
              <div className="relative">
                <p className="text-base font-semibold text-lime-500">Dein Team</p>
                <p className="font-display mt-3 text-3xl leading-[1.1] sm:text-4xl">
                  {team.downline.length} {team.downline.length === 1 ? "Partner" : "Partnerinnen und Partner"} auf dem Weg.
                </p>
                <p className="mt-4 text-lg text-white/75">
                  <span className="tabular font-semibold text-white">{compact(teamReported)}</span> von {compact(teamTarget)} gemeldet
                </p>
                <p className="mt-5 flex items-center gap-1 text-[17px] text-sky-300">
                  Team-Cockpit <ChevronRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
                </p>
              </div>
              <div className="h-32" />
            </Link>
          </Reveal>
        )}
      </section>

      {level && (
        <p className="text-center text-sm text-faint">
          {level.name} · Eingereichtes und Abgerechnetes findest du im Detail unter{" "}
          <Link href="/vorgaenge?ansicht=abrechnung" className="text-sky-500 hover:underline">
            Vorgänge
          </Link>
          .
        </p>
      )}
    </div>
  );
}
