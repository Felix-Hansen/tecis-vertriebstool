import { ActionForm, FormActions, SubmitButton } from "@/components/forms";
import { Field, Input, Select, Textarea } from "@/components/ui";
import type { Tables } from "@/lib/supabase/database.types";
import { markLost, reportDeal, reportSale, saveDeal, settleDeal, submitDeal } from "./actions";

type Deal = Tables<"deals">;
type Category = Tables<"product_categories">;
type ActivityType = Tables<"activity_types">;

export function DealForm({
  deal,
  categories,
  meetingTypes,
  defaultMonth,
}: {
  deal?: Deal;
  categories: Category[];
  meetingTypes: ActivityType[];
  defaultMonth: string;
}) {
  const groups = [...new Set(categories.map((c) => c.group_name))];
  return (
    <>
      <ActionForm action={saveDeal}>
        {deal && <input type="hidden" name="id" value={deal.id} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kundenreferenz" hint="Ein Kürzel genügt – bitte keine Klarnamen.">
            <Input name="customer_ref" required maxLength={60} defaultValue={deal?.customer_ref} placeholder="z. B. K-2041" />
          </Field>
          <Field label="Produktart">
            <Select name="product_category_id" defaultValue={deal?.product_category_id ?? ""}>
              <option value="">Bitte wählen</option>
              {groups.map((g) => (
                <optgroup key={g} label={g}>
                  {categories
                    .filter((c) => c.group_name === g && (c.is_active || c.id === deal?.product_category_id))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </Select>
          </Field>
          <Field label="Produktbezeichnung">
            <Input name="product_name" maxLength={120} defaultValue={deal?.product_name ?? ""} placeholder="Tarif oder Kurzbeschreibung" />
          </Field>
          <Field label="Gesellschaft">
            <Input name="partner_company" maxLength={120} defaultValue={deal?.partner_company ?? ""} />
          </Field>
          <Field label="Gesprächsart">
            <Select name="meeting_type_id" defaultValue={deal?.meeting_type_id ?? ""}>
              <option value="">–</option>
              {meetingTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Termin">
            <Input name="appointment_date" type="date" defaultValue={deal?.appointment_date ?? ""} />
          </Field>
          <Field label="Geplant für Monat">
            <Input name="planned_month" type="month" required defaultValue={(deal?.planned_month ?? defaultMonth).slice(0, 7)} />
          </Field>
          <Field label="Geplantes Volumen" hint="Netto-Volumen laut Volumentabelle.">
            <Input name="planned_volume" inputMode="numeric" required defaultValue={deal ? Number(deal.planned_volume) : ""} placeholder="z. B. 20520" className="tabular" />
          </Field>
          <Field label="Notiz" className="sm:col-span-2">
            <Textarea name="note" rows={2} defaultValue={deal?.note ?? ""} />
          </Field>
          <label className="flex items-center gap-3 text-sm text-ink sm:col-span-2">
            <input type="checkbox" name="is_own_contract" defaultChecked={deal?.is_own_contract ?? false} className="size-4 accent-navy-800" />
            Eigengeschäft (ich bin selbst Kunde, Beitragszahler oder versicherte Person)
          </label>
        </div>
        <FormActions>
          <SubmitButton>{deal ? "Speichern" : "Vorgang anlegen"}</SubmitButton>
        </FormActions>
      </ActionForm>
      {(deal?.status === "geplant" || deal?.status === "gemeldet") && (
        <ActionForm action={markLost} className="mt-6 border-t border-line pt-5">
          <input type="hidden" name="id" value={deal.id} />
          <SubmitButton variant="danger" size="sm">
            Nicht zustande gekommen
          </SubmitButton>
        </ActionForm>
      )}
    </>
  );
}

export function ReportDealForm({ deal, today }: { deal: Deal; today: string }) {
  return (
    <ActionForm action={reportDeal}>
      <input type="hidden" name="id" value={deal.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Gemeldet am">
          <Input name="reported_at" type="date" required defaultValue={today} max={today} />
        </Field>
        <Field label="Gemeldetes Volumen" hint={`Geplant waren ${Number(deal.planned_volume).toLocaleString("de-DE")}.`}>
          <Input name="reported_volume" inputMode="numeric" required defaultValue={Number(deal.planned_volume)} className="tabular" />
        </Field>
      </div>
      <FormActions>
        <SubmitButton>Umsatz melden</SubmitButton>
      </FormActions>
    </ActionForm>
  );
}

/** Schnellmeldung: wenige Angaben, sofort als erreicht gezählt. Details lassen sich später ergänzen. */
export function ReportSaleForm({ categories, today }: { categories: Category[]; today: string }) {
  const groups = [...new Set(categories.map((c) => c.group_name))];
  return (
    <ActionForm action={reportSale}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Volumen" hint="Netto-Volumen laut Volumentabelle." className="sm:col-span-2">
          <Input name="reported_volume" inputMode="numeric" required autoFocus placeholder="z. B. 20520" className="tabular text-2xl font-semibold" />
        </Field>
        <Field label="Kundenreferenz" hint="Ein Kürzel genügt – bitte keine Klarnamen.">
          <Input name="customer_ref" required maxLength={60} placeholder="z. B. K-2041" />
        </Field>
        <Field label="Gemeldet am">
          <Input name="reported_at" type="date" required defaultValue={today} max={today} />
        </Field>
        <Field label="Produktart">
          <Select name="product_category_id" defaultValue="">
            <option value="">Bitte wählen</option>
            {groups.map((g) => (
              <optgroup key={g} label={g}>
                {categories
                  .filter((c) => c.group_name === g && c.is_active)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </Select>
        </Field>
        <Field label="Produktbezeichnung (optional)">
          <Input name="product_name" maxLength={120} />
        </Field>
      </div>
      <FormActions>
        <SubmitButton>Umsatz melden</SubmitButton>
      </FormActions>
    </ActionForm>
  );
}

export function SubmitDealForm({ deal, today }: { deal: Deal; today: string }) {
  return (
    <ActionForm action={submitDeal}>
      <input type="hidden" name="id" value={deal.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Eingereicht am">
          <Input name="submitted_at" type="date" required defaultValue={today} max={today} />
        </Field>
        <Field label="Eingereichtes Volumen" hint={`${deal.reported_volume ? "Gemeldet" : "Geplant"} waren ${Number(deal.reported_volume ?? deal.planned_volume).toLocaleString("de-DE")}.`}>
          <Input name="submitted_volume" inputMode="numeric" required defaultValue={Number(deal.reported_volume ?? deal.planned_volume)} className="tabular" />
        </Field>
      </div>
      <FormActions>
        <SubmitButton>Als eingereicht buchen</SubmitButton>
      </FormActions>
    </ActionForm>
  );
}

export function SettleDealForm({ deal, today, rate }: { deal: Deal; today: string; rate: number }) {
  const volume = Number(deal.submitted_volume ?? deal.planned_volume);
  return (
    <ActionForm action={settleDeal}>
      <input type="hidden" name="deal_id" value={deal.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Art der Position">
          <Select name="kind" defaultValue="abschluss">
            <option value="abschluss">Abschlussprovision</option>
            <option value="korrektur">Nachzahlung / Korrektur</option>
            <option value="storno">Storno (Rückbelastung)</option>
          </Select>
        </Field>
        <Field label="Abrechnungsdatum">
          <Input name="settled_at" type="date" required defaultValue={today} max={today} />
        </Field>
        <Field label="Abgerechnetes Netto-Volumen">
          <Input name="volume" inputMode="numeric" required defaultValue={volume} className="tabular" />
        </Field>
        <Field label="Provision in Euro" hint={`Leer lassen für ${rate.toLocaleString("de-DE")} ‰ vom Volumen.`}>
          <Input name="commission" inputMode="decimal" placeholder={((volume * rate) / 1000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} className="tabular" />
        </Field>
        <Field label="Abrechnung" className="sm:col-span-2">
          <Input name="statement_label" maxLength={80} placeholder="z. B. Zweitabrechnung 11/2026" />
        </Field>
      </div>
      <FormActions>
        <SubmitButton>Abrechnung erfassen</SubmitButton>
      </FormActions>
    </ActionForm>
  );
}
