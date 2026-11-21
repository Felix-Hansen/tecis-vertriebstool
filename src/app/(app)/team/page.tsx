import Link from "next/link";
import { ArrowUpRight, ChevronRight, HeartHandshake, TrendingUp } from "lucide-react";
import { CountUp, Reveal } from "@/components/motion";
import { Avatar, Badge, Card, courseStatus, EmptyState, LinkButton, PageHeader, Progress, SectionTitle, Tabs } from "@/components/ui";
import { monthLabel } from "@/lib/dates";
import { compact, firstName, num, pct } from "@/lib/format";
import { getTeamOverview, subtree, totals, type MemberRow } from "@/lib/team";

export const metadata = { title: "Team" };

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ bereich?: string; ansicht?: string }> }) {
  const { bereich, ansicht } = await searchParams;
  const view = ansicht === "partner" ? "partner" : "ueberblick";
  const overview = await getTeamOverview();
  const { rows, month, expected, userId } = overview;

  if (rows.length <= 1) {
    return (
      <div>
        <PageHeader title="Team" eyebrow="Gemeinsam wachsen" />
        <EmptyState
          title="Noch kein Team zugeordnet"
          text="Sobald dir Partnerinnen und Partner zugeordnet sind, siehst du hier ihre Entwicklung."
          action={<LinkButton href="/karriere">Mein Weg zur Führungskraft</LinkButton>}
        />
      </div>
    );
  }

  const directs = rows.filter((r) => r.depth === 1);
  const scopeRoot = bereich && directs.some((d) => d.profile.id === bereich) ? bereich : userId;
  const scope = subtree(rows, scopeRoot);
  const partners = scope.filter((r) => r.profile.id !== userId);
  const t = totals(scope);
  const ratio = t.target > 0 ? t.reported / t.target : 0;
  const status = courseStatus(ratio, expected);

  const promotions = partners
    .filter((r) => r.evaluation && !r.evaluation.special && r.evaluation.overallPct >= 0.7)
    .sort((a, b) => b.evaluation!.overallPct - a.evaluation!.overallPct);
  const needSupport = partners
    .map((r) => {
      const reasons: string[] = [];
      if (!r.hasMonthPlan) reasons.push("kein Monatsplan");
      else if (expected > 0.25 && r.monthRatio / expected < 0.65) reasons.push("hinter Monatsplan");
      if (!r.hasWeekPlan) reasons.push("keine Wochenplanung");
      if (r.overdueTasks >= 3) reasons.push(`${r.overdueTasks} überfällige Aufgaben`);
      return { r, reasons };
    })
    .filter((x) => x.reasons.length)
    .sort((a, b) => b.reasons.length - a.reasons.length);

  const rowStatus = (r: MemberRow) => (r.hasMonthPlan ? courseStatus(r.monthRatio, expected) : { tone: "neutral" as const, label: "Kein Plan" });

  return (
    <div className="space-y-6">
      <div>
        <PageHeader
          eyebrow="Gemeinsam wachsen"
          title="Team"
          lead={`${partners.length} ${partners.length === 1 ? "Partner" : "Partnerinnen und Partner"} im ${monthLabel(month)}. Du siehst, wo sie stehen – die Pläne gehören ihnen.`}
          actions={
            <LinkButton href="/karriere?ansicht=beispiel" variant="secondary">
              Ist- und Soll-Struktur
            </LinkButton>
          }
        />

        {/* Bereichsauswahl */}
        <nav className="mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" aria-label="Teambereich">
          {[{ id: userId, label: "Gesamtes Team" }, ...directs.filter((d) => d.teamSize > 0).map((d) => ({ id: d.profile.id, label: `Bereich ${firstName(d.profile.full_name)}` }))].map((item) => (
            <Link
              key={item.id}
              href={`/team${item.id === userId ? (view === "partner" ? "?ansicht=partner" : "") : `?bereich=${item.id}${view === "partner" ? "&ansicht=partner" : ""}`}`}
              scroll={false}
              className={`rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors duration-300 ${
                item.id === scopeRoot ? "bg-navy-800 text-white" : "bg-surface text-muted hover:text-ink"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <Tabs
          active={view}
          items={[
            { key: "ueberblick", label: "Überblick", href: scopeRoot === userId ? "/team" : `/team?bereich=${scopeRoot}` },
            { key: "partner", label: "Alle Partner", href: scopeRoot === userId ? "/team?ansicht=partner" : `/team?bereich=${scopeRoot}&ansicht=partner`, count: partners.length },
          ]}
        />

        <div className={view === "ueberblick" ? "grid gap-4 lg:grid-cols-[1.25fr_1fr]" : "hidden"}>
          <Reveal>
            <Card tone="navy" className="h-full">
              <div className="flex items-start justify-between gap-4">
                <p className="text-sm text-white/70">Gemeldet im {monthLabel(month)}</p>
                {t.target > 0 && <Badge tone={status.tone === "good" ? "lime" : "onNavy"}>{status.label}</Badge>}
              </div>
              <p className="tabular mt-1 text-5xl font-semibold tracking-tight sm:text-6xl">
                <CountUp value={t.reported} />
              </p>
              <p className="mt-2 text-white/70">
                von {num(t.target)} geplant · {pct(ratio)}
              </p>
              <div className="mt-4">
                <Progress value={ratio} marker={expected} tone="lime" size="lg" onNavy label="Teamziel" />
              </div>
              <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-white/15 pt-4">
                <div>
                  <dt className="text-sm text-white/60">Für den Monat geplant</dt>
                  <dd className="tabular mt-1 text-xl font-semibold">{compact(t.planned)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-white/60">Eingereicht</dt>
                  <dd className="tabular mt-1 text-xl font-semibold">{compact(t.submitted)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-white/60">Abgerechnet</dt>
                  <dd className="tabular mt-1 text-xl font-semibold">{compact(t.settled)}</dd>
                </div>
              </dl>
            </Card>
          </Reveal>
          <div className="grid grid-cols-2 gap-4">
            {[
              { label: "Aktive Partner", value: partners.length, sub: `${partners.filter((p) => p.hasWeekPlan).length} mit Wochenplan` },
              { label: "Wartet auf Abrechnung", value: t.pipelineSubmitted, sub: "eingereichtes Volumen" },
              { label: "Gemeldet, nicht eingereicht", value: t.pipelineReported, sub: "nächster Schritt: einreichen" },
              { label: "Offene Aufgaben", value: t.openTasks, sub: `${t.overdueTasks} überfällig` },
            ].map((k, i) => (
              <Reveal key={k.label} delay={90 + i * 60}>
                <Card className="h-full p-5 sm:p-6">
                  <p className="text-sm text-muted">{k.label}</p>
                  <p className="tabular mt-2 text-3xl font-semibold tracking-tight text-navy-800">
                    {k.value >= 10000 ? compact(k.value) : <CountUp value={k.value} />}
                  </p>
                  <p className="mt-1 text-sm text-muted">{k.sub}</p>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>
      </div>

      {/* Hinweise */}
      <section className={view === "ueberblick" ? "grid gap-4 lg:grid-cols-2" : "hidden"}>
        <Reveal>
          <Card className="h-full">
            <SectionTitle hint="Wer ist nah an der nächsten Stufe?">
              <span className="flex items-center gap-2">
                <TrendingUp className="size-6 text-sky-500" /> Beförderungen in Sicht
              </span>
            </SectionTitle>
            {promotions.length ? (
              <ul className="space-y-5">
                {promotions.slice(0, 4).map(({ profile, evaluation }, i) => (
                  <li key={profile.id}>
                    <Link href={`/team/${profile.id}`} className="group block">
                      <div className="mb-2 flex items-baseline justify-between gap-3">
                        <span className="font-medium text-ink group-hover:text-sky-500">
                          {profile.full_name} <span className="font-normal text-muted">→ {evaluation!.target.name}</span>
                        </span>
                        <span className="tabular text-lg font-semibold text-navy-800">{pct(evaluation!.overallPct)}</span>
                      </div>
                      <Progress value={evaluation!.overallPct} tone="sky" size="sm" delay={150 + i * 80} label={profile.full_name} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">Aktuell ist niemand über 70 % auf dem Weg zur nächsten Stufe.</p>
            )}
          </Card>
        </Reveal>
        <Reveal delay={90}>
          <Card className="h-full">
            <SectionTitle hint="Anlässe für ein Gespräch – keine Bewertung.">
              <span className="flex items-center gap-2">
                <HeartHandshake className="size-6 text-sky-500" /> Unterstützung hilfreich
              </span>
            </SectionTitle>
            {needSupport.length ? (
              <ul className="divide-y divide-line">
                {needSupport.slice(0, 4).map(({ r, reasons }) => (
                  <li key={r.profile.id}>
                    <Link href={`/team/${r.profile.id}`} className="group flex items-center gap-3 py-2">
                      <Avatar name={r.profile.full_name} size="sm" tone="sand" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-ink group-hover:text-sky-500">{r.profile.full_name}</span>
                        <span className="block truncate text-sm text-muted">{reasons.join(" · ")}</span>
                      </span>
                      <ChevronRight className="size-4 text-faint" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">Alle haben geplant und liegen im Rahmen. Stark.</p>
            )}
          </Card>
        </Reveal>
      </section>

      {/* Alle Partner */}
      <section className={view === "partner" ? undefined : "hidden"}>
        <Reveal>
          <SectionTitle hint="Eingerückt nach Zuordnung. Ein Klick öffnet die Entwicklung der Person.">Dein Team im Überblick</SectionTitle>
        </Reveal>
        <Reveal>
          <Card className="overflow-x-auto p-0 sm:p-0">
            <table className="w-full min-w-[760px] text-left text-[15px]">
              <thead>
                <tr className="text-sm text-muted">
                  <th className="px-6 py-4 font-medium">Person</th>
                  <th className="px-3 py-4 font-medium">Monat</th>
                  <th className="px-3 py-4 text-right font-medium">Gemeldet / Ziel</th>
                  <th className="px-3 py-4 font-medium">Nächste Stufe</th>
                  <th className="px-6 py-4" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line border-t border-line">
                {scope.map((r) => {
                  const isMe = r.profile.id === userId;
                  const s = rowStatus(r);
                  const base = scope[0]!.depth;
                  return (
                    <tr key={r.profile.id} className="group transition-colors hover:bg-sand-100">
                      <td className="px-6 py-3.5">
                        <Link href={isMe ? "/" : `/team/${r.profile.id}`} className="flex items-center gap-3" style={{ paddingLeft: `${(r.depth - base) * 1.5}rem` }}>
                          <Avatar name={r.profile.full_name} size="sm" tone={isMe ? "lime" : "navy"} />
                          <span>
                            <span className="block font-medium text-ink group-hover:text-sky-500">
                              {r.profile.full_name}
                              {isMe && <span className="font-normal text-muted"> (du)</span>}
                            </span>
                            <span className="block text-xs text-muted">
                              {r.level?.name ?? "–"}
                              {r.teamSize > 0 ? ` · ${r.teamSize} direkt zugeordnet` : ""}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-3.5">
                        <Badge tone={s.tone}>{s.label}</Badge>
                      </td>
                      <td className="px-3 py-3.5 text-right">
                        <span className="tabular font-semibold text-navy-800">{num(r.reported)}</span>
                        <span className="tabular text-muted"> / {num(r.target)}</span>
                        <div className="mt-1.5 ml-auto w-36">
                          <Progress value={r.monthRatio} marker={expected} tone={s.tone === "bad" ? "bad" : s.tone === "warn" ? "warn" : "navy"} size="sm" label="Monatsziel" />
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        {r.evaluation && !r.evaluation.special ? (
                          <div className="w-40">
                            <div className="mb-1.5 flex justify-between text-xs text-muted">
                              <span className="truncate">{r.evaluation.target.name}</span>
                              <span className="tabular">{pct(r.evaluation.overallPct)}</span>
                            </div>
                            <Progress value={r.evaluation.overallPct} tone="sky" size="sm" label="Nächste Stufe" />
                          </div>
                        ) : (
                          <span className="text-sm text-muted">{r.evaluation?.target.name ?? "–"}</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        {!isMe && (
                          <Link href={`/team/${r.profile.id}`} aria-label={`${r.profile.full_name} öffnen`} className="inline-flex text-faint group-hover:text-sky-500">
                            <ArrowUpRight className="size-5" />
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </Reveal>
      </section>

      {/* Führungsreflexion */}
      <Reveal className={view === "partner" ? undefined : "hidden"}>
        <section className="rounded-(--radius-card) bg-lime-500 p-6 text-navy-800 sm:p-8">
          <p className="text-base font-semibold">Für dich als Führungskraft</p>
          <h2 className="font-display mt-2 max-w-3xl text-2xl leading-[1.1] sm:text-3xl">
            Wo braucht dein Team gerade dich – und wo nur etwas Raum?
          </h2>
          <ul className="mt-4 grid gap-x-10 gap-y-1.5 text-[15px] sm:grid-cols-2">
            <li>Welche Partner sind nicht auf Kurs?</li>
            <li>Welche Entwicklungsgespräche stehen an?</li>
            <li>Wer steht kurz vor der nächsten Stufe?</li>
            <li>Welche Maßnahme nimmst du dir selbst vor?</li>
          </ul>
          <div className="mt-5">
            <LinkButton href="/aufgaben" variant="navy">
              Maßnahme festhalten
            </LinkButton>
          </div>
        </section>
      </Reveal>
    </div>
  );
}
