import { Pencil, Plus, ShieldCheck } from "lucide-react";
import { ActionForm, FormActions, Modal, SubmitButton } from "@/components/forms";
import { Reveal } from "@/components/motion";
import { Avatar, Badge, Card, Field, Input, PageHeader, SectionTitle, Select, Tabs, Textarea } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { TRACK_LABEL, type Level, type Profile } from "@/lib/career";
import { getConfig, getVisibleProfiles } from "@/lib/data";
import { formatDate, todayISO } from "@/lib/dates";
import { num, promille } from "@/lib/format";
import { createUser, saveConfigItem, saveLevel, updateUser } from "./actions";

export const metadata = { title: "Administration" };

const PERIOD_LABEL = { none: "kein Zeitraum", since_start: "ab Tätigkeitsbeginn", rolling_6m: "rollierend 6 Monate" } as const;

const editTrigger = "flex size-9 items-center justify-center rounded-full text-faint transition-colors hover:bg-sand-200 hover:text-ink";

function LevelForm({ level }: { level: Level }) {
  return (
    <ActionForm action={saveLevel}>
      <input type="hidden" name="id" value={level.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bezeichnung">
          <Input name="name" required defaultValue={level.name} />
        </Field>
        <Field label="Provisionssatz in ‰">
          <Input name="provision_rate" inputMode="decimal" required defaultValue={String(level.provision_rate).replace(".", ",")} className="tabular" />
        </Field>
        <Field label="Netto-Teamvolumen">
          <Input name="req_team_volume" inputMode="numeric" defaultValue={level.req_team_volume ?? ""} className="tabular" />
        </Field>
        <Field label="Netto-Eigenvolumen">
          <Input name="req_own_volume" inputMode="numeric" defaultValue={level.req_own_volume ?? ""} className="tabular" />
        </Field>
        <Field label="Bewertungszeitraum">
          <Select name="period" defaultValue={level.period}>
            <option value="rolling_6m">Rollierend 6 Monate</option>
            <option value="since_start">Additiv ab Tätigkeitsbeginn</option>
            <option value="none">Kein Zeitraum / Sonderkriterien</option>
          </Select>
        </Field>
        <Field label="Beförderungsquote Qualität (max. %)">
          <Input name="quality_max_pct" inputMode="decimal" defaultValue={level.quality_max_pct ?? ""} className="tabular" />
        </Field>
        <Field label="Bereichsregel" hint="z. B. 40/70 oder 40/70/90. Leer = keine.">
          <Input name="area_caps" defaultValue={level.area_caps?.join("/") ?? ""} className="tabular" />
        </Field>
        <Field label="Max. Anteil Profiberater-Linien (%)">
          <Input name="profi_cap_pct" inputMode="numeric" defaultValue={level.profi_cap_pct ?? ""} className="tabular" />
        </Field>
        <Field label="Provisionshaftungseinbehalt (%)">
          <Input name="retention_pct" inputMode="decimal" required defaultValue={String(level.retention_pct).replace(".", ",")} className="tabular" />
        </Field>
        <label className="flex items-center gap-3 self-end pb-3 text-sm text-ink">
          <input type="checkbox" name="is_active" defaultChecked={level.is_active} className="size-4 accent-navy-800" /> Stufe ist aktiv
        </label>
        <Field label="Qualifikation" className="sm:col-span-2">
          <Input name="qualification" defaultValue={level.qualification ?? ""} />
        </Field>
        <Field label="Hinweise" className="sm:col-span-2">
          <Textarea name="notes" rows={2} defaultValue={level.notes ?? ""} />
        </Field>
      </div>
      <FormActions>
        <SubmitButton>Speichern</SubmitButton>
      </FormActions>
    </ActionForm>
  );
}

function PersonFields({ person, levels, people }: { person?: Profile; levels: Level[]; people: Profile[] }) {
  return (
    <>
      <Field label="Name" className="sm:col-span-2">
        <Input name="full_name" required defaultValue={person?.full_name} />
      </Field>
      <Field label="Karrierestufe">
        <Select name="career_level_id" required defaultValue={person?.career_level_id ?? levels[0]?.id}>
          {levels.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Führungskraft">
        <Select name="manager_id" defaultValue={person?.manager_id ?? ""}>
          <option value="">Keine (oberste Ebene)</option>
          {people
            .filter((p) => p.id !== person?.id && p.is_active)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
        </Select>
      </Field>
    </>
  );
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ bereich?: string }> }) {
  const { bereich } = await searchParams;
  const view = ["personen", "stammdaten", "protokoll"].includes(bereich ?? "") ? bereich! : "stufen";
  const { supabase, userId } = await requireAdmin();
  const config = await getConfig();
  const people = await getVisibleProfiles();
  const levelName = new Map(config.levels.map((l) => [l.id, l.name]));
  const personName = new Map(people.map((p) => [p.id, p.full_name]));

  return (
    <div>
      <PageHeader
        eyebrow="Regeln statt Quellcode"
        title="Administration"
        lead="Karrierestufen, Personen und Stammdaten deiner Organisation. Jede Änderung wird protokolliert."
      />
      <Tabs
        active={view}
        items={[
          { key: "stufen", label: "Karrierestufen", href: "/admin" },
          { key: "personen", label: "Personen", href: "/admin?bereich=personen", count: people.length },
          { key: "stammdaten", label: "Stammdaten", href: "/admin?bereich=stammdaten" },
          { key: "protokoll", label: "Protokoll", href: "/admin?bereich=protokoll" },
        ]}
      />

      {view === "stufen" && (
        <div className="space-y-12">
          {(["qualifikation", "berater", "fuehrung", "profi"] as const).map((track) => (
            <section key={track}>
              <Reveal>
                <SectionTitle>{TRACK_LABEL[track]}</SectionTitle>
              </Reveal>
              <Reveal>
                <Card className="overflow-x-auto p-0 sm:p-0">
                  <table className="w-full min-w-[720px] text-left text-[15px]">
                    <thead>
                      <tr className="text-sm text-muted">
                        <th className="px-6 py-4 font-medium">Stufe</th>
                        <th className="px-3 py-4 text-right font-medium">Satz</th>
                        <th className="px-3 py-4 text-right font-medium">Teamvolumen</th>
                        <th className="px-3 py-4 text-right font-medium">Eigenvolumen</th>
                        <th className="px-3 py-4 font-medium">Zeitraum</th>
                        <th className="px-3 py-4 font-medium">Regel</th>
                        <th className="px-6 py-4" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line border-t border-line">
                      {config.levels
                        .filter((l) => l.track === track)
                        .map((l) => (
                          <tr key={l.id} className={l.is_active ? "" : "opacity-50"}>
                            <td className="px-6 py-3.5 font-medium text-navy-800">{l.name}</td>
                            <td className="tabular px-3 py-3.5 text-right">{promille(l.provision_rate)}</td>
                            <td className="tabular px-3 py-3.5 text-right">{l.req_team_volume ? num(Number(l.req_team_volume)) : "–"}</td>
                            <td className="tabular px-3 py-3.5 text-right">{l.req_own_volume ? num(Number(l.req_own_volume)) : "–"}</td>
                            <td className="px-3 py-3.5 text-sm text-muted">{PERIOD_LABEL[l.period]}</td>
                            <td className="px-3 py-3.5">{l.area_caps?.length ? <Badge tone="sky">{l.area_caps.join("/")}</Badge> : <span className="text-muted">–</span>}</td>
                            <td className="px-6 py-3.5 text-right">
                              <Modal trigger={<Pencil className="size-4" />} ariaLabel={`${l.name} bearbeiten`} title={l.name} description="Änderungen gelten sofort für alle Auswertungen." variant="bare" triggerClassName={editTrigger} wide>
                                <LevelForm level={l} />
                              </Modal>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </Card>
              </Reveal>
            </section>
          ))}
          <p className="text-sm leading-relaxed text-faint">
            Vorbelegt nach Vertriebspartnervertrag Anlage 5 (gültig ab 01/2026). Maßgeblich ist immer der Vertrag.
          </p>
        </div>
      )}

      {view === "personen" && (
        <div>
          <div className="mb-6 flex justify-end">
            <Modal
              trigger={
                <>
                  <Plus className="size-4" /> Person anlegen
                </>
              }
              title="Neue Person"
              description="Legt ein Anmeldekonto an. Gib das Startpasswort persönlich weiter; es kann im Profil geändert werden."
              wide
            >
              <ActionForm action={createUser}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <PersonFields levels={config.levels.filter((l) => l.is_active)} people={people} />
                  <Field label="E-Mail-Adresse">
                    <Input name="email" type="email" required autoComplete="off" />
                  </Field>
                  <Field label="Startpasswort" hint="Mindestens 10 Zeichen.">
                    <Input name="password" type="text" required minLength={10} autoComplete="off" />
                  </Field>
                  <Field label="Tätigkeitsbeginn">
                    <Input name="start_date" type="date" required defaultValue={todayISO()} />
                  </Field>
                  <label className="flex items-center gap-3 self-end pb-3 text-sm text-ink">
                    <input type="checkbox" name="is_admin" className="size-4 accent-navy-800" /> Administrator
                  </label>
                </div>
                <FormActions>
                  <SubmitButton>Person anlegen</SubmitButton>
                </FormActions>
              </ActionForm>
            </Modal>
          </div>
          <Reveal>
            <Card className="overflow-x-auto p-0 sm:p-0">
              <table className="w-full min-w-[680px] text-left text-[15px]">
                <thead>
                  <tr className="text-sm text-muted">
                    <th className="px-6 py-4 font-medium">Person</th>
                    <th className="px-3 py-4 font-medium">Stufe</th>
                    <th className="px-3 py-4 font-medium">Führungskraft</th>
                    <th className="px-3 py-4 font-medium">Status</th>
                    <th className="px-6 py-4" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line border-t border-line">
                  {people.map((p) => (
                    <tr key={p.id} className={p.is_active ? "" : "opacity-50"}>
                      <td className="px-6 py-3.5">
                        <span className="flex items-center gap-3">
                          <Avatar name={p.full_name} size="sm" tone="sand" />
                          <span>
                            <span className="block font-medium text-navy-800">{p.full_name}</span>
                            <span className="block text-xs text-muted">{p.email}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-3.5">{p.career_level_id ? levelName.get(p.career_level_id) : "–"}</td>
                      <td className="px-3 py-3.5 text-muted">{p.manager_id ? (personName.get(p.manager_id) ?? "–") : "–"}</td>
                      <td className="px-3 py-3.5">
                        <span className="flex flex-wrap gap-1.5">
                          {p.is_admin && (
                            <Badge tone="navy">
                              <ShieldCheck className="size-3" /> Admin
                            </Badge>
                          )}
                          <Badge tone={p.is_active ? "good" : "neutral"}>{p.is_active ? "aktiv" : "deaktiviert"}</Badge>
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <Modal trigger={<Pencil className="size-4" />} ariaLabel={`${p.full_name} bearbeiten`} title={p.full_name} description={p.email} variant="bare" triggerClassName={editTrigger} wide>
                          <ActionForm action={updateUser}>
                            <input type="hidden" name="id" value={p.id} />
                            <div className="grid gap-4 sm:grid-cols-2">
                              <PersonFields person={p} levels={config.levels.filter((l) => l.is_active || l.id === p.career_level_id)} people={people} />
                              <label className="flex items-center gap-3 text-sm text-ink">
                                <input type="checkbox" name="is_admin" defaultChecked={p.is_admin} disabled={p.id === userId} className="size-4 accent-navy-800" /> Administrator
                                {p.id === userId && <input type="hidden" name="is_admin" value="on" />}
                              </label>
                              <label className="flex items-center gap-3 text-sm text-ink">
                                <input type="checkbox" name="is_active" defaultChecked={p.is_active} disabled={p.id === userId} className="size-4 accent-navy-800" /> Zugang aktiv
                                {p.id === userId && <input type="hidden" name="is_active" value="on" />}
                              </label>
                            </div>
                            <p className="mt-4 text-sm leading-relaxed text-muted">
                              Bei einer neuen Stufe beginnt automatisch ein neuer Bewertungszeitraum.
                            </p>
                            <FormActions>
                              <SubmitButton>Speichern</SubmitButton>
                            </FormActions>
                          </ActionForm>
                        </Modal>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </Reveal>
        </div>
      )}

      {view === "stammdaten" && (
        <div className="grid gap-4 lg:grid-cols-3">
          {(
            [
              { table: "activity_types", title: "Gesprächsarten", items: config.activityTypes.map((i) => ({ id: i.id, name: i.name, active: i.is_active, group: i.funnel_step ? `Trichter ${i.funnel_step}` : null })) },
              { table: "product_categories", title: "Produktarten", items: config.productCategories.map((i) => ({ id: i.id, name: i.name, active: i.is_active, group: i.group_name })) },
              { table: "task_types", title: "Aufgabenarten", items: config.taskTypes.map((i) => ({ id: i.id, name: i.name, active: i.is_active, group: null })) },
            ] as const
          ).map((block, b) => (
            <Reveal key={block.table} delay={b * 90}>
              <Card className="h-full">
                <SectionTitle>{block.title}</SectionTitle>
                <ul className="divide-y divide-line">
                  {block.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-2 py-2.5">
                      <span className={`min-w-0 flex-1 truncate text-[15px] ${item.active ? "text-ink" : "text-faint line-through"}`}>{item.name}</span>
                      {item.group && <span className="shrink-0 text-xs text-muted">{item.group}</span>}
                      <Modal trigger={<Pencil className="size-3.5" />} ariaLabel={`${item.name} bearbeiten`} title={item.name} variant="bare" triggerClassName={editTrigger}>
                        <ActionForm action={saveConfigItem}>
                          <input type="hidden" name="table" value={block.table} />
                          <input type="hidden" name="id" value={item.id} />
                          <Field label="Bezeichnung">
                            <Input name="name" required defaultValue={item.name} />
                          </Field>
                          {block.table === "product_categories" && (
                            <Field label="Gruppe" className="mt-4">
                              <Input name="group_name" defaultValue={item.group ?? ""} />
                            </Field>
                          )}
                          <label className="mt-4 flex items-center gap-3 text-sm text-ink">
                            <input type="checkbox" name="is_active" defaultChecked={item.active} className="size-4 accent-navy-800" /> Aktiv (zur Auswahl anbieten)
                          </label>
                          <FormActions>
                            <SubmitButton>Speichern</SubmitButton>
                          </FormActions>
                        </ActionForm>
                      </Modal>
                    </li>
                  ))}
                </ul>
                <ActionForm action={saveConfigItem} resetOnSuccess className="mt-5 border-t border-line pt-5">
                  <input type="hidden" name="table" value={block.table} />
                  <input type="hidden" name="is_active" value="on" />
                  <div className="flex gap-2">
                    <Input name="name" required placeholder="Neuer Eintrag" aria-label={`${block.title}: neuer Eintrag`} />
                    <SubmitButton variant="secondary" ariaLabel="Hinzufügen">
                      <Plus className="size-4" />
                    </SubmitButton>
                  </div>
                </ActionForm>
              </Card>
            </Reveal>
          ))}
        </div>
      )}

      {view === "protokoll" && <Protokoll supabase={supabase} personName={personName} />}
    </div>
  );
}

const TABLE_LABEL: Record<string, string> = {
  career_levels: "Karrierestufe",
  activity_types: "Gesprächsart",
  product_categories: "Produktart",
  task_types: "Aufgabenart",
  profiles: "Person",
  deals: "Vorgang",
  settlements: "Abrechnung",
};
const ACTION_LABEL: Record<string, string> = { insert: "angelegt", update: "geändert", delete: "gelöscht" };

async function Protokoll({
  supabase,
  personName,
}: {
  supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"];
  personName: Map<string, string>;
}) {
  const { data } = await supabase
    .from("audit_log")
    .select("id, table_name, action, actor_id, owner_id, created_at, new_data, old_data")
    .not("actor_id", "is", null)
    .order("id", { ascending: false })
    .limit(60);
  const label = (row: NonNullable<typeof data>[number]) => {
    const d = (row.new_data ?? row.old_data ?? {}) as Record<string, unknown>;
    return String(d.name ?? d.full_name ?? d.product_name ?? d.customer_ref ?? d.statement_label ?? "");
  };
  return (
    <Reveal>
      <Card>
        <SectionTitle hint="Wer hat wann was geändert. Automatisch erfasst, nicht veränderbar.">Änderungsprotokoll</SectionTitle>
        {data?.length ? (
          <ul className="divide-y divide-line">
            {data.map((row) => (
              <li key={row.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3 text-[15px]">
                <span className="w-36 shrink-0 text-sm text-muted">
                  {formatDate(row.created_at.slice(0, 10))} · {row.created_at.slice(11, 16)}
                </span>
                <span className="font-medium text-ink">{row.actor_id ? (personName.get(row.actor_id) ?? "Unbekannt") : "System"}</span>
                <span className="text-muted">
                  hat {TABLE_LABEL[row.table_name] ?? row.table_name} {label(row) ? `„${label(row)}“ ` : ""}
                  {ACTION_LABEL[row.action] ?? row.action}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Noch keine Änderungen durch angemeldete Personen.</p>
        )}
      </Card>
    </Reveal>
  );
}
