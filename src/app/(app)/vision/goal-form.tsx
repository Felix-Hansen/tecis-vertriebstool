import { ActionForm, FormActions, SubmitButton } from "@/components/forms";
import { GOAL_CATEGORIES } from "@/components/goal-art";
import { Field, Input, Select, Textarea } from "@/components/ui";
import type { GoalWithImage } from "@/lib/goal-images";
import { deleteGoal, saveGoal } from "./actions";
import { ImagePicker } from "./image-picker";

export function GoalForm({ goal, userId, firstGoal = false }: { goal?: GoalWithImage; userId: string; firstGoal?: boolean }) {
  return (
    <>
      <ActionForm action={saveGoal}>
        {goal && <input type="hidden" name="id" value={goal.id} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Was möchtest du erreichen?" className="sm:col-span-2">
            <Input name="title" required maxLength={120} defaultValue={goal?.title} placeholder="z. B. Ein Zuhause mit Garten" />
          </Field>
          <Field label="Lebensbereich" className="sm:col-span-2">
            <Select name="category" defaultValue={goal?.category ?? "freiheit"}>
              {GOAL_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <ImagePicker
            userId={userId}
            initialValue={goal?.image_url ?? null}
            initialPreview={goal?.image_src ?? null}
            initialCredit={goal?.image_credit ?? null}
            defaultQuery=""
            initialCategory={goal?.category ?? "freiheit"}
          />
          <Field
            label="Warum ist dir das wichtig?"
            hint="Dein persönliches Warum. Dieser Satz begleitet dich auf deiner Startseite."
            className="sm:col-span-2"
          >
            <Textarea name="meaning" defaultValue={goal?.meaning ?? ""} placeholder="Was verändert sich für dich, wenn du es erreicht hast?" />
          </Field>
          <Field label="Wie sieht es konkret aus?" className="sm:col-span-2">
            <Textarea name="description" rows={2} defaultValue={goal?.description ?? ""} />
          </Field>
          <Field label="Bis wann?">
            <Input name="target_date" type="date" defaultValue={goal?.target_date ?? ""} />
          </Field>
          <Field label="Finanzieller Zielwert (optional)" hint="In Euro, falls sich dein Ziel beziffern lässt.">
            <Input name="target_amount" inputMode="decimal" defaultValue={goal?.target_amount ?? ""} placeholder="z. B. 90.000" />
          </Field>
          <Field label="Priorität">
            <Select name="priority" defaultValue={String(goal?.priority ?? 2)}>
              <option value="1">Herzensziel</option>
              <option value="2">Wichtig</option>
              <option value="3">Schön zu haben</option>
            </Select>
          </Field>
          <Field label={`Wie weit bist du?`} hint="Deine eigene Einschätzung in Prozent.">
            <Input name="progress_pct" type="number" min={0} max={100} step={5} defaultValue={goal?.progress_pct ?? 0} />
          </Field>
          <Field label="Status">
            <Select name="status" defaultValue={goal?.status ?? "aktiv"}>
              <option value="aktiv">Aktiv</option>
              <option value="erreicht">Erreicht</option>
              <option value="pausiert">Pausiert</option>
            </Select>
          </Field>
        </div>

        <div className="mt-5 space-y-3 rounded-2xl bg-sand-100 p-4">
          <label className="flex items-start gap-3 text-sm text-navy-800">
            <input type="checkbox" name="is_north_star" defaultChecked={goal?.is_north_star ?? firstGoal} className="mt-0.5 size-4 accent-navy-800" />
            <span>
              <span className="font-medium">Das ist mein Leitstern</span>
              <span className="block text-muted">Erscheint dauerhaft auf deiner Startseite und in der Navigation.</span>
            </span>
          </label>
          <label className="flex items-start gap-3 text-sm text-navy-800">
            <input type="checkbox" name="shared_with_upline" defaultChecked={goal?.shared_with_upline ?? false} className="mt-0.5 size-4 accent-navy-800" />
            <span>
              <span className="font-medium">Mit meiner Führungskraft teilen</span>
              <span className="block text-muted">Ohne Haken bleibt dieses Ziel privat – niemand außer dir kann es sehen.</span>
            </span>
          </label>
        </div>

        <FormActions>
          <SubmitButton>{goal ? "Speichern" : "Ziel festhalten"}</SubmitButton>
        </FormActions>
      </ActionForm>

      {goal && (
        <ActionForm action={deleteGoal} className="mt-6 border-t border-line pt-5">
          <input type="hidden" name="id" value={goal.id} />
          <SubmitButton variant="danger" size="sm">
            Ziel löschen
          </SubmitButton>
        </ActionForm>
      )}
    </>
  );
}
