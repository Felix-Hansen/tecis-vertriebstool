"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Calculator, Minus, Plus } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Button, Field, Input, Progress, Textarea } from "@/components/ui";
import { planBackward, targetsFromPlan, type ActivityType, type Funnel } from "@/lib/funnel";
import { bumpActivity, saveMonthPlan, saveWeekPlan } from "./actions";

type TypeLite = Pick<ActivityType, "id" | "key" | "name" | "funnel_step" | "is_active" | "category" | "org_id" | "sort_order">;

/** Monatsplan: Volumenziel eingeben, Gespräche daraus berechnen lassen, selbst anpassen, bestätigen. */
export function MonthPlanForm({
  month,
  types,
  funnel,
  initialVolume,
  initialTargets,
  note,
  confirmed,
}: {
  month: string;
  types: TypeLite[];
  funnel: Funnel;
  initialVolume: number;
  initialTargets: Record<string, number>;
  note: string;
  confirmed: boolean;
}) {
  const [volume, setVolume] = useState(String(initialVolume || ""));
  const [targets, setTargets] = useState<Record<string, string>>(
    Object.fromEntries(types.map((t) => [t.key, initialTargets[t.key] !== undefined ? String(initialTargets[t.key]) : ""])),
  );
  const steps = types.filter((t) => t.funnel_step !== null).sort((a, b) => (a.funnel_step ?? 0) - (b.funnel_step ?? 0));
  const plan = planBackward(Number(volume.replace(/\./g, "")) || 0, funnel, steps as ActivityType[]);

  const calculate = () => {
    const derived = targetsFromPlan(plan);
    setTargets((t) => ({ ...t, ...Object.fromEntries(Object.entries(derived).map(([k, v]) => [k, String(v)])) }));
  };

  return (
    <ActionForm action={saveMonthPlan}>
      <input type="hidden" name="month" value={month} />
      <Field label="Mein Volumenziel für diesen Monat" hint="Netto-Volumen, das du in diesem Monat melden möchtest.">
        <Input
          name="target_volume"
          inputMode="numeric"
          required
          value={volume}
          onChange={(e) => setVolume(e.target.value)}
          placeholder="z. B. 100000"
          className="tabular text-2xl font-semibold"
        />
      </Field>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sand-100 px-4 py-3">
        <p className="text-sm text-muted">
          Entspricht etwa <span className="tabular font-semibold text-ink">{plan.deals}</span> Abschlüssen bei deinen Quoten.
        </p>
        <Button type="button" variant="secondary" size="sm" onClick={calculate}>
          <Calculator className="size-4" /> Gespräche berechnen
        </Button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {types.map((t) => (
          <Field key={t.key} label={t.name}>
            <Input
              name={`t_${t.key}`}
              type="number"
              min={0}
              inputMode="numeric"
              value={targets[t.key] ?? ""}
              onChange={(e) => setTargets((prev) => ({ ...prev, [t.key]: e.target.value }))}
              placeholder="0"
              className="tabular"
            />
          </Field>
        ))}
      </div>

      <Field label="Notiz für mich (optional)" className="mt-4">
        <Textarea name="note" rows={2} defaultValue={note} placeholder="Worauf will ich diesen Monat besonders achten?" />
      </Field>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <SubmitButton name="intent" value="confirm">
          {confirmed ? "Änderungen bestätigen" : "Plan bestätigen"}
        </SubmitButton>
        <SubmitButton name="intent" value="save" variant="secondary">
          Als Entwurf speichern
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function WeekPlanForm({
  weekStart,
  types,
  initialVolume,
  initialTargets,
  focus,
  confirmed,
}: {
  weekStart: string;
  types: TypeLite[];
  initialVolume: number;
  initialTargets: Record<string, number>;
  focus: string;
  confirmed: boolean;
}) {
  return (
    <ActionForm action={saveWeekPlan}>
      <input type="hidden" name="week_start" value={weekStart} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Volumenziel der Woche" className="sm:col-span-2">
          <Input name="target_volume" inputMode="numeric" defaultValue={initialVolume || ""} placeholder="0" className="tabular" />
        </Field>
        {types.map((t) => (
          <Field key={t.key} label={t.name}>
            <Input name={`t_${t.key}`} type="number" min={0} inputMode="numeric" defaultValue={initialTargets[t.key] ?? ""} placeholder="0" className="tabular" />
          </Field>
        ))}
        <Field label="Mein Fokus diese Woche" hint="Ein Satz genügt." className="sm:col-span-2">
          <Input name="focus" defaultValue={focus} maxLength={300} placeholder="z. B. Jede Empfehlung noch am selben Tag anrufen" />
        </Field>
      </div>
      <div className="mt-6">
        <SubmitButton>{confirmed ? "Änderungen bestätigen" : "Wochenziele bestätigen"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

/** Zähler für die Woche: ein Tipp pro Gespräch. Aktualisiert sich sofort, gespeichert wird im Hintergrund. */
export function ActivityCounters({
  rows,
  date,
  readOnly,
}: {
  rows: { id: string; key: string; name: string; target: number; actual: number }[];
  date: string;
  readOnly: boolean;
}) {
  const [, startTransition] = useTransition();
  const [optimistic, bump] = useOptimistic(
    Object.fromEntries(rows.map((r) => [r.id, r.actual])),
    (state: Record<string, number>, change: { id: string; delta: number }) => ({
      ...state,
      [change.id]: Math.max(0, (state[change.id] ?? 0) + change.delta),
    }),
  );

  const change = (id: string, delta: 1 | -1) =>
    startTransition(async () => {
      bump({ id, delta });
      await bumpActivity(id, date, delta);
    });

  return (
    <ul className="divide-y divide-line">
      {rows.map((row, i) => {
        const actual = optimistic[row.id] ?? row.actual;
        const reached = row.target > 0 && actual >= row.target;
        return (
          <li key={row.id} className="flex items-center gap-4 py-4">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <span className="truncate text-[15px] font-medium text-ink">{row.name}</span>
                <span className="tabular shrink-0 text-sm text-muted">
                  <span className={`text-xl font-semibold ${reached ? "text-good" : "text-navy-800"}`}>{actual}</span>
                  {row.target > 0 ? ` / ${row.target}` : ""}
                </span>
              </div>
              <Progress value={row.target ? actual / row.target : 0} tone={reached ? "good" : "sky"} size="sm" delay={100 + i * 60} label={row.name} />
            </div>
            {!readOnly && (
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => change(row.id, -1)}
                  disabled={actual === 0}
                  aria-label={`${row.name}: eins weniger`}
                  className="flex size-10 items-center justify-center rounded-full bg-sand-200 text-ink transition-all duration-200 hover:bg-sand-300 active:scale-90 disabled:opacity-30"
                >
                  <Minus className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => change(row.id, 1)}
                  aria-label={`${row.name}: eins mehr`}
                  className="flex size-10 items-center justify-center rounded-full bg-sky-500 text-white transition-all duration-200 hover:bg-[#0aaaf0] active:scale-90"
                >
                  <Plus className="size-4" />
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
