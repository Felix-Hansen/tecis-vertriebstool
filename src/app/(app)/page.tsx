import Link from "next/link";
import { ArrowRight, CalendarCheck, ChevronRight, Plus, Sparkles, Star } from "lucide-react";
import { Modal } from "@/components/forms";
import { GoalArt } from "@/components/goal-art";
import { CountUp } from "@/components/motion";
import { TerminlagePanel } from "@/components/terminlage-panel";
import { courseStatus, LinkButton, Progress, type BadgeTone } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { evaluate, levelMap, nextStep, pathTo } from "@/lib/career";
import { getConfig, getReportedVolumes, getSettledVolumes, getTeam, sumFor } from "@/lib/data";
import { formatDate, formatDayLong, monthLabel, monthProgress, monthStart, todayISO } from "@/lib/dates";
import { clamp01, compact, firstName, num } from "@/lib/format";
import { resolveFunnel } from "@/lib/funnel";
import { withImages } from "@/lib/goal-images";
import { getMonthFigures, getMonthPlans } from "@/lib/overview";
import { getTerminlage } from "@/lib/terminlage";
import { ReportSaleForm } from "./vorgaenge/deal-forms";

export const metadata = { title: "Heute" };

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("de-DE", { hour: "numeric", hour12: false, timeZone: "Europe/Berlin" }).format(new Date()));
  if (hour < 11) return "Guten Morgen";
  if (hour < 18) return "Hallo";
  return "Guten Abend";
}

const STATUS_TEXT: Partial<Record<BadgeTone, string>> = { good: "text-good", warn: "text-warn", bad: "text-bad", sky: "text-sky-500" };

/** Ein Glied der Kette: großes Ziel → Monat → Termine. */
function Step({
  label,
  value,
  sub,
  ratio,
  marker,
  tone,
  status,
  href,
  index,
}: {
  index: number;
  label: string;
  value: React.ReactNode;
  sub: string;
  ratio: number;
  marker?: number;
  tone: "navy" | "sky" | "lime";
  status?: { tone: BadgeTone; label: string };
  href: string;
}) {
  return (
    <li className="relative min-w-0 animate-rise" style={{ animationDelay: `${350 + index * 110}ms` }}>
      <Link href={href} className="tile tile-sm group block rounded-2xl bg-sand-100 px-4 py-3.5 hover:bg-white">
        <p className="truncate text-xs font-semibold text-sky-500">{label}</p>
        <p className="tabular mt-1 text-[1.7rem] leading-none font-semibold tracking-tight text-navy-800">{value}</p>
        <p className="mt-1 truncate text-[13px] text-muted">
          {sub}
          {status && <span className={`font-semibold ${STATUS_TEXT[status.tone] ?? "text-muted"}`}> · {status.label}</span>}
        </p>
        <div className="mt-2.5">
          <Progress value={ratio} marker={marker} tone={tone} size="sm" label={label} />
        </div>
      </Link>
    </li>
  );
}

export default async function DashboardPage() {
  const { supabase, userId, profile } = await getSession();
  const today = todayISO();
  const month = monthStart(today);

  const [terminlage, config, team, volumes, figures, northStar, plan, tasks] = await Promise.all([
    getTerminlage(),
    getConfig(),
    getTeam(),
    getSettledVolumes(),
    getMonthFigures(userId, month),
    supabase.from("vision_goals").select("*").eq("user_id", userId).eq("is_north_star", true).maybeSingle(),
    supabase.from("career_plans").select("*").eq("user_id", userId).maybeSingle(),
    supabase
      .from("tasks")
      .select("id, title, due_date")
      .eq("user_id", userId)
      .neq("status", "erledigt")
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(3),
  ]);

  const levels = config.levels;
  const byId = levelMap(levels);
  const target = plan.data?.target_level_id ? byId.get(plan.data.target_level_id) : undefined;
  const path = pathTo(levels, profile.career_level_id, plan.data?.target_level_id ?? null);
  const step = nextStep(levels, profile, plan.data?.target_level_id);
  const ev = step ? evaluate({ person: profile, target: step, levels, tree: team.tree, volumes: volumes.index, today }) : null;
  const star = northStar.data ? (await withImages(supabase, [northStar.data]))[0]! : null;

  // 1. Großes Ziel: Fortschritt zur Zielposition
  const stepsTotal = Math.max(1, path.length);
  const bigTarget = target ?? step;
  const bigRatio = ev && !ev.special ? ev.overallPct / stepsTotal : 0;
  const bigHas = ev && !ev.special ? (ev.reqTeam !== null ? ev.teamVolumeCounted : ev.ownVolume) : 0;
  const bigNeed = ev && !ev.special ? (ev.reqTeam ?? ev.reqOwn ?? 0) : 0;

  // 2. Monat: erreicht ist, was gemeldet wurde
  const expected = monthProgress(today);
  const monthRatio = figures.target > 0 ? figures.reported / figures.target : 0;
  const monthName = monthLabel(month).split(" ")[0]!;

  // 3. Termine im Monat und die Rechnung dahinter
  const week = terminlage.weeks[terminlage.defaultIndex];
  const current = terminlage.weeks[0];
  const funnel = resolveFunnel(config.org.default_funnel, profile.funnel);
  const deals = figures.target > 0 ? Math.ceil(figures.target / funnel.avg_volume) : 0;
  const weekTarget = week.ownTarget ?? week.suggested;
  // Termine des Monats inklusive der schon stehenden Termine der kommenden Woche (falls sie zum Monat zählt)
  const next = terminlage.weeks[1];
  const monthAppointments = next.monthName === current.monthName ? next.monthDone : current.monthDone;

  // Team (nur mit zugeordneten Partnern)
  const hasTeam = team.downline.length > 0;
  const teamIds = new Set(team.members.map((m) => m.id));
  const teamReported = hasTeam ? sumFor(await getReportedVolumes(), teamIds, month) : 0;
  const teamTarget = hasTeam
    ? (await getMonthPlans(month)).filter((p) => teamIds.has(p.user_id)).reduce((s, p) => s + Number(p.target_volume), 0)
    : 0;

  const why: string[] = [];
  if (bigTarget && bigNeed) why.push(`${bigTarget.name}: ${compact(bigNeed)}`);
  if (figures.target > 0) why.push(`${num(figures.target)} im ${monthName}`);
  if (deals) why.push(`${deals} Abschlüsse`);
  if (current.monthTarget) why.push(`${current.monthTarget} Termine`);
  if (weekTarget) why.push(`${weekTarget} ${week.label === "Diese Woche" ? "diese" : "kommende"} Woche`);

  return (
    <div className="lg:flex lg:min-h-[min(calc(100dvh-6.75rem),44rem)] lg:flex-col">
      <header className="mb-3 flex animate-fade items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl text-navy-800 sm:text-3xl">
            {greeting()}, {firstName(profile.full_name)}.{" "}
            <span className="text-base font-medium tracking-normal text-muted max-sm:block sm:text-xl">{formatDayLong(today)}</span>
          </h1>
        </div>
        <Modal
          trigger={
            <>
              <Plus className="size-4" /> <span className="max-sm:hidden">Umsatz</span> melden
            </>
          }
          title="Umsatz melden"
          description="Was du meldest, zählt sofort als erreicht. Einreichung und Abrechnung folgen später."
          triggerClassName="shrink-0"
          wide
        >
          <ReportSaleForm categories={config.productCategories} today={today} />
        </Modal>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Das große Ziel als Bild */}
        <section className="tile tile-lg relative flex min-h-[24rem] animate-fly-left flex-col overflow-hidden rounded-[2rem] bg-navy-800 text-white">
          {star?.image_src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={star.image_src} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <GoalArt seed={star?.motif ?? "standard"} className="absolute inset-0 size-full opacity-50" />
          )}
          <div className="absolute inset-0 bg-linear-to-t from-navy-950/90 via-navy-950/30 to-navy-950/40" />
          <div className="relative flex flex-1 flex-col p-6 sm:p-8">
            <p className="flex items-center gap-2 text-sm font-semibold text-lime-500">
              <Sparkles className="size-4" /> Mein Warum
            </p>
            <div className="mt-auto">
              {star ? (
                <>
                  <h2 className="font-display text-4xl leading-[1.03] text-balance sm:text-5xl">{star.title}</h2>
                  {star.meaning && <p className="mt-3 line-clamp-3 text-[17px] leading-snug font-medium text-white/85">{star.meaning}</p>}
                </>
              ) : (
                <>
                  <h2 className="font-display text-4xl leading-[1.03] sm:text-5xl">Wofür machst du das alles?</h2>
                  <p className="mt-3 text-[17px] leading-snug font-medium text-white/85">Such dir ein Bild aus, bei dem du sofort Lust bekommst.</p>
                  <div className="mt-5">
                    <LinkButton href="/vision" variant="accent">
                      Mein Ziel festhalten <ArrowRight className="size-4" />
                    </LinkButton>
                  </div>
                </>
              )}
              {bigTarget && (
                <Link href="/karriere" className="group mt-5 block rounded-2xl bg-navy-950/55 p-4 ring-1 ring-white/15 transition-colors hover:bg-navy-950/70">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lime-500 text-navy-800">
                      <Star className="size-4 fill-navy-800" />
                    </span>
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block text-xs text-white/70">Dein Weg dorthin</span>
                      <span className="block truncate font-semibold">
                        {bigTarget.name}
                        {plan.data?.target_date ? ` · bis ${monthLabel(plan.data.target_date)}` : ""}
                      </span>
                    </span>
                    <span className="tabular text-2xl font-semibold">
                      <CountUp value={Math.round(clamp01(bigRatio) * 100)} suffix=" %" />
                    </span>
                  </div>
                  <div className="mt-3">
                    <Progress value={bigRatio} tone="lime" size="sm" onNavy label="Fortschritt zur Zielposition" />
                  </div>
                </Link>
              )}
              {star?.image_credit && <p className="mt-2 text-[10px] text-white/40">{star.image_credit}</p>}
            </div>
          </div>
        </section>

        <div className="grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:grid-rows-[auto_minmax(0,1fr)]">
          {/* Die Kette: großes Ziel → Monat → Termine, mit Rechenweg */}
          <section className="tile animate-rise rounded-(--radius-card) bg-surface p-4 max-lg:order-2 [animation-delay:150ms]">
            <ol className="grid gap-2 sm:grid-cols-3 sm:gap-3">
              <Step
                index={0}
                label={bigTarget ? `Großes Ziel · ${bigTarget.name}` : "Großes Ziel"}
                value={bigTarget && bigNeed ? <CountUp value={Math.round(clamp01(bigRatio) * 100)} suffix=" %" /> : "–"}
                sub={bigTarget && bigNeed ? `${compact(bigHas)} von ${compact(bigNeed)}` : "Lege fest, wohin dein Weg führt"}
                ratio={bigRatio}
                tone="navy"
                href="/karriere"
              />
              <Step
                index={1}
                label={`${monthName} · gemeldet`}
                value={figures.target > 0 ? <CountUp value={figures.reported} /> : "–"}
                sub={figures.target > 0 ? `von ${num(figures.target)}` : "Noch kein Monatsziel"}
                ratio={monthRatio}
                marker={figures.target > 0 ? expected : undefined}
                status={figures.target > 0 ? courseStatus(monthRatio, expected) : undefined}
                tone="sky"
                href="/planung"
              />
              <Step
                index={2}
                label={`${monthName} · Termine`}
                value={current.monthTarget ? <CountUp value={monthAppointments} /> : "–"}
                sub={current.monthTarget ? `von ${current.monthTarget} stehen` : "Noch kein Terminziel"}
                ratio={current.monthTarget ? monthAppointments / current.monthTarget : 0}
                tone="lime"
                href="/planung?ansicht=woche"
              />
            </ol>
            {why.length >= 3 ? (
              <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 px-1 text-[13px] text-muted">
                <span className="font-semibold text-navy-800">Warum?</span>
                {why.map((part, i) => (
                  <span key={part} className="flex items-center gap-1.5">
                    {i > 0 && <ChevronRight className="size-3.5 text-faint" />}
                    <span className={i === why.length - 1 ? "font-semibold text-navy-800" : ""}>{part}</span>
                  </span>
                ))}
              </p>
            ) : (
              <p className="mt-3 text-[13px] text-muted">
                Sobald Zielposition und Monatsziel stehen, siehst du hier die Rechnung: vom großen Ziel bis zu den Terminen dieser Woche.{" "}
                <Link href="/planung" className="text-sky-500 hover:underline">
                  Monat planen
                </Link>
              </p>
            )}
          </section>

          <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            {/* Diese Woche: Terminlage */}
            <div className="tile animate-rise rounded-(--radius-card) [animation-delay:300ms]">
              <TerminlagePanel data={terminlage} goalTitle={star?.title ?? null} />
            </div>

            {/* Als Nächstes */}
            <section className="tile flex animate-fly-right flex-col rounded-(--radius-card) bg-surface p-4 sm:p-5 [animation-delay:450ms]">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl text-navy-800">Als Nächstes</h2>
                <Link href="/aufgaben" className="flex items-center gap-0.5 text-sm whitespace-nowrap text-sky-500 hover:underline">
                  Alle <ChevronRight className="size-4" />
                </Link>
              </div>
              {tasks.data?.length ? (
                <ul className="mt-2 divide-y divide-line">
                  {tasks.data.map((t) => {
                    const overdue = t.due_date !== null && t.due_date < today;
                    return (
                      <li key={t.id} className="flex items-start gap-2.5 py-2">
                        <CalendarCheck className={`mt-0.5 size-4 shrink-0 ${overdue ? "text-bad" : "text-faint"}`} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm leading-snug text-ink">{t.title}</span>
                          <span className={`text-xs ${overdue ? "text-bad" : "text-muted"}`}>
                            {overdue ? "überfällig" : t.due_date === today ? "heute" : t.due_date ? `bis ${formatDate(t.due_date)}` : ""}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted">Keine offenen Aufgaben. Gut gemacht.</p>
              )}
              {hasTeam && (
                <Link href="/team" className="group mt-auto flex items-center gap-3 rounded-2xl bg-sand-100 p-3.5 transition-colors hover:bg-sand-200">
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-sky-500">Dein Team · {team.downline.length} Partner</span>
                    <span className="tabular block truncate text-sm text-ink">
                      <span className="font-semibold text-navy-800">{compact(teamReported)}</span> / {compact(teamTarget)} gemeldet
                    </span>
                  </span>
                  <ChevronRight className="size-4 text-faint transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
