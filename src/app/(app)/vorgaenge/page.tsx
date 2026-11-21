import { ArrowRight, Clock, Pencil, Plus } from "lucide-react";
import { Modal } from "@/components/forms";
import { CountUp, Reveal } from "@/components/motion";
import { Badge, Card, EmptyState, PageHeader, Progress, SectionTitle, Tabs } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { getConfig, getPlannedVolumes, getReportedVolumes, getSettledVolumes, getSubmittedVolumes, sumFor } from "@/lib/data";
import { addMonths, daysBetween, formatDate, monthLabel, monthStart, monthYearShort, todayISO } from "@/lib/dates";
import { eur, eurExact, num } from "@/lib/format";
import type { Tables } from "@/lib/supabase/database.types";
import { DealForm, ReportDealForm, SettleDealForm, SubmitDealForm } from "./deal-forms";

export const metadata = { title: "Vorgänge" };

type Deal = Tables<"deals">;

export default async function VorgaengePage({ searchParams }: { searchParams: Promise<{ ansicht?: string }> }) {
  const { ansicht } = await searchParams;
  const view = ansicht === "produktion" || ansicht === "abrechnung" ? ansicht : "pipeline";
  const { supabase, userId, profile } = await getSession();
  const config = await getConfig();
  const today = todayISO();
  const month = monthStart(today);
  const rate = Number(config.levels.find((l) => l.id === profile.career_level_id)?.provision_rate ?? 0);
  const categoryName = new Map(config.productCategories.map((c) => [c.id, c.name]));
  const meetingTypes = config.activityTypes.filter((t) => t.is_active && t.category === "kunde");

  const [openRes, countsRes] = await Promise.all([
    supabase
      .from("deals")
      .select("*")
      .eq("user_id", userId)
      .in("status", ["geplant", "gemeldet", "eingereicht"])
      .order("planned_month")
      .order("created_at")
      .limit(500),
    supabase.from("v_pipeline").select("*").eq("user_id", userId).maybeSingle(),
  ]);
  const open = openRes.data ?? [];
  const planned = open.filter((d) => d.status === "geplant");
  const reported = open.filter((d) => d.status === "gemeldet").sort((a, b) => (a.reported_at ?? "").localeCompare(b.reported_at ?? ""));
  const submitted = open.filter((d) => d.status === "eingereicht").sort((a, b) => (a.submitted_at ?? "").localeCompare(b.submitted_at ?? ""));
  const pipeline = countsRes.data;

  const newDeal = (
    <Modal
      trigger={
        <>
          <Plus className="size-4" /> Neuer Vorgang
        </>
      }
      title="Neuer Vorgang"
      description="Halte fest, was du planst. Einreichen und abrechnen folgen später als eigene Schritte."
      wide
    >
      <DealForm categories={config.productCategories} meetingTypes={meetingTypes} defaultMonth={month} />
    </Modal>
  );

  const title = (d: Deal) => d.product_name || (d.product_category_id ? categoryName.get(d.product_category_id) : null) || "Vorgang";

  const editButton = (d: Deal) => (
    <Modal
      trigger={<Pencil className="size-4" />}
      ariaLabel="Vorgang bearbeiten"
      title="Vorgang bearbeiten"
      variant="bare"
      triggerClassName="flex size-9 items-center justify-center rounded-full text-faint transition-colors hover:bg-sand-200 hover:text-ink"
      wide
    >
      <DealForm deal={d} categories={config.productCategories} meetingTypes={meetingTypes} defaultMonth={month} />
    </Modal>
  );

  return (
    <div>
      <PageHeader
        eyebrow="Geplant. Gemeldet. Eingereicht. Abgerechnet."
        title="Vorgänge"
        lead="Erreicht ist, was du gemeldet hast. Hier siehst du im Detail, was danach noch eingereicht und abgerechnet werden muss."
        actions={newDeal}
      />
      <Tabs
        active={view}
        items={[
          { key: "pipeline", label: "Pipeline", href: "/vorgaenge", count: open.length },
          { key: "produktion", label: "Produktion", href: "/vorgaenge?ansicht=produktion" },
          { key: "abrechnung", label: "Abrechnung", href: "/vorgaenge?ansicht=abrechnung" },
        ]}
      />

      {/* ------------------------------ Pipeline ------------------------------ */}
      {view === "pipeline" &&
        (open.length === 0 ? (
          <EmptyState title="Noch nichts in der Pipeline" text="Lege deinen ersten Vorgang an – am besten direkt nach dem Gespräch." action={newDeal} />
        ) : (
          <div className="grid gap-10 lg:grid-cols-3 lg:gap-4">
            {[
              {
                key: "geplant",
                title: "Geplant",
                hint: "Nächster Schritt: melden.",
                volume: Number(pipeline?.planned_volume ?? 0),
                deals: planned,
              },
              {
                key: "gemeldet",
                title: "Gemeldet",
                hint: "Zählt als erreicht. Nächster Schritt: einreichen.",
                volume: Number(pipeline?.reported_volume ?? 0),
                deals: reported,
              },
              {
                key: "eingereicht",
                title: "Eingereicht",
                hint: "Wartet auf Abrechnung – das Älteste zuerst.",
                volume: Number(pipeline?.submitted_volume ?? 0),
                deals: submitted,
              },
            ].map((column, c) => (
              <section key={column.key}>
                <Reveal delay={c * 90}>
                  <div className={`rounded-(--radius-card) p-6 ${column.key === "gemeldet" ? "bg-navy-800 text-white" : "bg-surface"}`}>
                    <p className={`text-sm font-semibold ${column.key === "gemeldet" ? "text-lime-500" : "text-sky-500"}`}>{column.title}</p>
                    <p className="tabular mt-1 text-4xl font-semibold tracking-tight">
                      <CountUp value={column.volume} />
                    </p>
                    <p className={`mt-1 text-sm ${column.key === "gemeldet" ? "text-white/70" : "text-muted"}`}>
                      {column.deals.length} {column.deals.length === 1 ? "Vorgang" : "Vorgänge"} · {column.hint}
                    </p>
                  </div>
                </Reveal>
                <ul className="mt-3 space-y-3">
                  {column.deals.map((d, i) => {
                    const days = d.submitted_at ? daysBetween(d.submitted_at, today) : 0;
                    const volume = Number(column.key === "geplant" ? d.planned_volume : column.key === "gemeldet" ? d.reported_volume : d.submitted_volume);
                    return (
                      <Reveal key={d.id} as="li" delay={Math.min(i, 6) * 50}>
                        <div className="tile rounded-3xl bg-surface p-5">
                          <div className="flex items-start gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold text-navy-800">{title(d)}</p>
                              <p className="truncate text-sm text-muted">
                                {d.customer_ref}
                                {d.partner_company ? ` · ${d.partner_company}` : ""}
                              </p>
                            </div>
                            {column.key !== "eingereicht" && editButton(d)}
                          </div>
                          <div className="mt-4 flex items-end justify-between gap-3">
                            <div>
                              <p className="tabular text-2xl font-semibold tracking-tight text-navy-800">{num(volume)}</p>
                              <p className="mt-0.5 text-xs text-muted">
                                {column.key === "geplant" && `für ${monthYearShort(d.planned_month)}`}
                                {column.key === "gemeldet" && `gemeldet ${formatDate(d.reported_at)}`}
                                {column.key === "eingereicht" && `eingereicht ${formatDate(d.submitted_at)}`}
                              </p>
                            </div>
                            {column.key === "geplant" && (
                              <Modal
                                trigger={
                                  <>
                                    Melden <ArrowRight className="size-3.5" />
                                  </>
                                }
                                title="Umsatz melden"
                                description={`${title(d)} · ${d.customer_ref}`}
                                size="sm"
                              >
                                <ReportDealForm deal={d} today={today} />
                              </Modal>
                            )}
                            {column.key === "gemeldet" && (
                              <Modal trigger="Einreichen" title="Vorgang einreichen" description={`${title(d)} · ${d.customer_ref}`} variant="secondary" size="sm">
                                <SubmitDealForm deal={d} today={today} />
                              </Modal>
                            )}
                            {column.key === "eingereicht" && (
                              <div className="flex items-center gap-2">
                                <Badge tone={days > 90 ? "bad" : days > 45 ? "warn" : "neutral"}>
                                  <Clock className="size-3" /> {days} T.
                                </Badge>
                                <Modal trigger="Abrechnen" title="Abrechnung erfassen" description={`${title(d)} · ${d.customer_ref}`} variant="secondary" size="sm">
                                  <SettleDealForm deal={d} today={today} rate={rate} />
                                </Modal>
                              </div>
                            )}
                          </div>
                          {column.key === "geplant" && d.planned_month < month && (
                            <p className="mt-3 text-xs font-medium text-warn">War für einen früheren Monat geplant</p>
                          )}
                        </div>
                      </Reveal>
                    );
                  })}
                  {column.deals.length === 0 && <li className="px-2 text-sm text-muted">Nichts in dieser Station.</li>}
                </ul>
              </section>
            ))}
          </div>
        ))}

      {/* ----------------------------- Produktion ----------------------------- */}
      {view === "produktion" && <Produktion userId={userId} today={today} />}

      {/* ----------------------------- Abrechnung ----------------------------- */}
      {view === "abrechnung" && <Abrechnung userId={userId} today={today} submitted={submitted} title={title} />}
    </div>
  );
}

/** Produktionssicht: je Monat geplant, gemeldet (= erreicht) und eingereicht – jeweils im eigenen Monat. */
async function Produktion({ userId, today }: { userId: string; today: string }) {
  const [planned, reported, submitted] = await Promise.all([getPlannedVolumes(), getReportedVolumes(), getSubmittedVolumes()]);
  const months = Array.from({ length: 8 }, (_, i) => addMonths(today, i - 6));
  const rows = months.map((m) => ({
    month: m,
    planned: planned.find((r) => r.user_id === userId && r.month === m)?.volume ?? 0,
    open: planned.find((r) => r.user_id === userId && r.month === m)?.open_volume ?? 0,
    reported: sumFor(reported, userId, m),
    submitted: sumFor(submitted, userId, m),
  }));
  const max = Math.max(1, ...rows.flatMap((r) => [r.planned, r.reported, r.submitted]));
  return (
    <Reveal>
      <Card>
        <SectionTitle hint="Geplant nach Planungsmonat, gemeldet nach Meldemonat, eingereicht nach Einreichungsmonat. Abrechnungen spielen hier keine Rolle.">
          Produktion nach Monat
        </SectionTitle>
        <ul className="divide-y divide-line">
          {rows.map((r, i) => (
            <li key={r.month} className="grid gap-3 py-5 sm:grid-cols-[9rem_1fr] sm:items-center">
              <p className={`text-[15px] ${r.month === monthStart(today) ? "font-semibold text-navy-800" : "text-ink"}`}>
                {monthLabel(r.month)}
                {r.month === monthStart(today) && <span className="ml-2 text-xs font-medium text-sky-500">aktuell</span>}
              </p>
              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  <span className="w-24 shrink-0 text-xs text-muted">Geplant</span>
                  <div className="flex-1">
                    <Progress value={r.planned / max} tone="sky" size="sm" delay={100 + i * 50} label="Geplant" />
                  </div>
                  <span className="tabular w-24 shrink-0 text-right text-sm text-ink">{num(r.planned)}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-24 shrink-0 text-xs font-medium text-ink">Gemeldet</span>
                  <div className="flex-1">
                    <Progress value={r.reported / max} tone="navy" size="sm" delay={130 + i * 50} label="Gemeldet" />
                  </div>
                  <span className="tabular w-24 shrink-0 text-right text-sm font-semibold text-navy-800">{num(r.reported)}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-24 shrink-0 text-xs text-muted">Eingereicht</span>
                  <div className="flex-1">
                    <Progress value={r.submitted / max} tone="good" size="sm" delay={160 + i * 50} label="Eingereicht" />
                  </div>
                  <span className="tabular w-24 shrink-0 text-right text-sm text-ink">{num(r.submitted)}</span>
                </div>
                {r.open > 0 && <p className="text-xs text-warn">{num(r.open)} aus diesem Monat noch nicht gemeldet</p>}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </Reveal>
  );
}

/** Abrechnungssicht: was tatsächlich in welchem Monat abgerechnet wurde – egal, wann es eingereicht war. */
async function Abrechnung({
  userId,
  today,
  submitted,
  title,
}: {
  userId: string;
  today: string;
  submitted: Deal[];
  title: (d: Deal) => string;
}) {
  const { supabase } = await getSession();
  const volumes = await getSettledVolumes();
  const months = Array.from({ length: 6 }, (_, i) => addMonths(today, i - 5));
  const month = monthStart(today);
  const rows = months.map((m) => {
    const own = volumes.rows.filter((r) => r.user_id === userId && r.month === m);
    return { month: m, volume: own.reduce((s, r) => s + r.volume, 0), commission: own.reduce((s, r) => s + r.commission, 0) };
  });
  const max = Math.max(1, ...rows.map((r) => r.volume));
  const { data: positions } = await supabase
    .from("settlements")
    .select("*, deals(customer_ref, product_name, submitted_at)")
    .eq("user_id", userId)
    .gte("settled_at", addMonths(month, -1))
    .order("settled_at", { ascending: false })
    .limit(60);
  const current = rows.at(-1)!;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
        <Reveal>
          <Card tone="navy" className="h-full">
            <p className="text-sm text-white/70">Abgerechnet im {monthLabel(month)}</p>
            <p className="tabular mt-2 text-6xl font-semibold tracking-tight">
              <CountUp value={current.volume} />
            </p>
            <p className="mt-2 text-xl text-lime-500">{eur(current.commission)} Provision</p>
            <p className="mt-6 text-sm leading-relaxed text-white/60">
              Enthält auch Vorgänge, die in früheren Monaten eingereicht wurden. Vor Provisionshaftungseinbehalt.
            </p>
          </Card>
        </Reveal>
        <Reveal delay={90}>
          <Card className="h-full">
            <SectionTitle>Abrechnung nach Monat</SectionTitle>
            <ul className="space-y-4">
              {rows.map((r, i) => (
                <li key={r.month} className="flex items-center gap-4">
                  <span className="w-20 shrink-0 text-sm text-muted">{monthYearShort(r.month)}</span>
                  <div className="flex-1">
                    <Progress value={Math.max(0, r.volume) / max} tone="good" delay={100 + i * 70} label={monthLabel(r.month)} />
                  </div>
                  <span className="tabular w-24 shrink-0 text-right text-sm font-semibold text-navy-800">{num(r.volume)}</span>
                  <span className="tabular hidden w-24 shrink-0 text-right text-sm text-muted sm:block">{eur(r.commission)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </Reveal>
      </div>

      <section>
        <Reveal>
          <SectionTitle hint="Jede Position zeigt, aus welchem Einreichungsmonat sie stammt.">Abrechnungspositionen</SectionTitle>
        </Reveal>
        <Reveal>
          <Card className="overflow-x-auto p-0 sm:p-0">
            <table className="w-full min-w-[640px] text-left text-[15px]">
              <thead>
                <tr className="text-sm text-muted">
                  <th className="px-6 py-4 font-medium">Abgerechnet</th>
                  <th className="px-3 py-4 font-medium">Vorgang</th>
                  <th className="px-3 py-4 font-medium">Eingereicht</th>
                  <th className="px-3 py-4 text-right font-medium">Volumen</th>
                  <th className="px-6 py-4 text-right font-medium">Provision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line border-t border-line">
                {(positions ?? []).map((p) => {
                  const deal = p.deals as { customer_ref: string; product_name: string | null; submitted_at: string | null } | null;
                  const crossMonth = deal?.submitted_at && monthStart(deal.submitted_at) !== monthStart(p.settled_at);
                  return (
                    <tr key={p.id}>
                      <td className="px-6 py-3.5 whitespace-nowrap">
                        {formatDate(p.settled_at)}
                        {p.statement_label && <span className="block text-xs text-muted">{p.statement_label}</span>}
                      </td>
                      <td className="px-3 py-3.5">
                        <span className="font-medium text-navy-800">{deal?.product_name ?? "Vorgang"}</span>
                        <span className="block text-xs text-muted">{deal?.customer_ref}</span>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        {deal?.submitted_at ? (
                          <Badge tone={crossMonth ? "sky" : "neutral"}>{monthYearShort(deal.submitted_at)}</Badge>
                        ) : (
                          "–"
                        )}
                        {p.kind !== "abschluss" && (
                          <Badge tone={p.kind === "storno" ? "bad" : "warn"} className="ml-1.5">
                            {p.kind === "storno" ? "Storno" : "Korrektur"}
                          </Badge>
                        )}
                      </td>
                      <td className={`tabular px-3 py-3.5 text-right ${Number(p.volume) < 0 ? "text-bad" : ""}`}>{num(Number(p.volume))}</td>
                      <td className={`tabular px-6 py-3.5 text-right font-medium ${Number(p.commission) < 0 ? "text-bad" : "text-navy-800"}`}>
                        {eurExact(Number(p.commission))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {(positions ?? []).length === 0 && <p className="p-6 text-muted">Noch keine Abrechnungspositionen.</p>}
          </Card>
        </Reveal>
      </section>

      <section>
        <Reveal>
          <SectionTitle hint="Eingereicht, aber noch nicht abgerechnet – mit Wartezeit.">Noch offen</SectionTitle>
        </Reveal>
        <Reveal>
          <Card>
            {submitted.length ? (
              <ul className="divide-y divide-line">
                {submitted.slice(0, 25).map((d) => {
                  const days = d.submitted_at ? daysBetween(d.submitted_at, today) : 0;
                  return (
                    <li key={d.id} className="flex items-center gap-4 py-3.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-navy-800">{title(d)}</p>
                        <p className="text-sm text-muted">
                          {d.customer_ref} · eingereicht {formatDate(d.submitted_at)}
                        </p>
                      </div>
                      <span className="tabular text-sm font-semibold text-navy-800">{num(Number(d.submitted_volume))}</span>
                      <Badge tone={days > 90 ? "bad" : days > 45 ? "warn" : "neutral"}>seit {days} Tagen</Badge>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-muted">Alles Eingereichte ist abgerechnet.</p>
            )}
          </Card>
        </Reveal>
      </section>
    </div>
  );
}
