import { Check, MessageCircleQuestion } from "lucide-react";
import { ActionForm, FormActions, Modal, SubmitButton } from "@/components/forms";
import { Badge, Field, Input, Textarea } from "@/components/ui";
import type { Tables } from "@/lib/supabase/database.types";
import { saveCheckin } from "./actions";

type Checkin = Tables<"checkins">;
export type CheckinKind = "start" | "mitte" | "abschluss";

/**
 * Der Reflexionsdialog stellt Fragen, statt Anweisungen zu geben.
 * Die Antworten gehören der Person – geteilt wird nur, was sie ausdrücklich freigibt.
 */
const DIALOGS: Record<
  CheckinKind,
  { day: string; title: string; questions: { key: string; label: string; placeholder?: string }[]; measures: boolean }
> = {
  start: {
    day: "Montag",
    title: "Start in die Woche",
    questions: [
      { key: "ziel", label: "Was ist dein wichtigstes Ziel in dieser Woche?" },
      { key: "termine", label: "Welche Termine stehen schon – und wo ist noch Luft?" },
      { key: "hindernis", label: "Was könnte dich aufhalten, und wie gehst du damit um?" },
    ],
    measures: false,
  },
  mitte: {
    day: "Mittwoch",
    title: "Zwischenstand",
    questions: [
      { key: "ursache", label: "Woran könnte das liegen?" },
      { key: "veraendern", label: "Was möchtest du konkret verändern, um bis Freitag auf Kurs zu kommen?" },
    ],
    measures: true,
  },
  abschluss: {
    day: "Freitag",
    title: "Wochenabschluss",
    questions: [
      { key: "gut", label: "Was hat gut funktioniert?" },
      { key: "schwierig", label: "Was hat nicht funktioniert?" },
      { key: "veraendern", label: "Was möchtest du verändern?" },
    ],
    measures: true,
  },
};

export function CheckinCard({
  kind,
  weekStart,
  existing,
  observation,
  suggested,
  readOnly,
}: {
  kind: CheckinKind;
  weekStart: string;
  existing?: Checkin;
  observation?: string;
  suggested: boolean;
  readOnly: boolean;
}) {
  const dialog = DIALOGS[kind];
  const answers = (existing?.answers ?? {}) as Record<string, string | string[]>;
  const measures = Array.isArray(answers.massnahmen) ? answers.massnahmen : [];

  return (
    <div className={`flex h-full flex-col rounded-(--radius-card) p-6 sm:p-7 ${suggested && !existing ? "bg-lime-500 text-navy-800" : "bg-surface"}`}>
      <div className="flex items-center justify-between gap-3">
        <p className={`text-sm font-medium ${suggested && !existing ? "" : "text-muted"}`}>{dialog.day}</p>
        {existing ? (
          <Badge tone="good">
            <Check className="size-3" /> erledigt
          </Badge>
        ) : suggested ? (
          <Badge tone="navy">jetzt dran</Badge>
        ) : null}
      </div>
      <p className="mt-2 font-display text-2xl text-navy-800">{dialog.title}</p>

      {existing ? (
        <dl className="mt-4 space-y-3 text-sm">
          {dialog.questions
            .filter((q) => typeof answers[q.key] === "string")
            .map((q) => (
              <div key={q.key}>
                <dt className="text-muted">{q.label}</dt>
                <dd className="mt-0.5 leading-relaxed text-ink">{answers[q.key] as string}</dd>
              </div>
            ))}
          {measures.length > 0 && (
            <div>
              <dt className="text-muted">Meine Maßnahmen</dt>
              <dd className="mt-1">
                <ul className="space-y-1">
                  {measures.map((m) => (
                    <li key={m} className="flex items-start gap-2 text-ink">
                      <Check className="mt-0.5 size-4 shrink-0 text-good" /> {m}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
        </dl>
      ) : (
        <p className={`mt-3 text-[15px] leading-relaxed ${suggested ? "" : "text-muted"}`}>
          {observation ?? dialog.questions[0]!.label}
        </p>
      )}

      {!readOnly && (
        <div className="mt-auto pt-6">
          <Modal
            trigger={
              <>
                <MessageCircleQuestion className="size-4" /> {existing ? "Ansehen und ergänzen" : "Reflexion starten"}
              </>
            }
            title={dialog.title}
            description={observation}
            variant={existing ? "secondary" : suggested ? "navy" : "primary"}
            size="sm"
            wide
          >
            <ActionForm action={saveCheckin}>
              <input type="hidden" name="week_start" value={weekStart} />
              <input type="hidden" name="kind" value={kind} />
              <div className="space-y-4">
                {dialog.questions.map((q) => (
                  <Field key={q.key} label={q.label}>
                    <Textarea name={`a_${q.key}`} defaultValue={(answers[q.key] as string) ?? ""} placeholder={q.placeholder} />
                  </Field>
                ))}
                {dialog.measures && (
                  <div>
                    <p className="mb-1.5 text-sm font-medium text-ink">Welche konkreten Maßnahmen nimmst du dir vor?</p>
                    <p className="mb-3 text-xs leading-relaxed text-muted">
                      Jede Maßnahme landet als Aufgabe in deiner Liste. Weniger ist mehr.
                    </p>
                    <div className="space-y-2">
                      {[0, 1, 2].map((i) => (
                        <Input key={i} name="massnahme" defaultValue={measures[i] ?? ""} maxLength={200} placeholder={i === 0 ? "z. B. Dienstag 17–18 Uhr Telefonblock" : "Weitere Maßnahme (optional)"} />
                      ))}
                    </div>
                  </div>
                )}
                <label className="flex items-start gap-3 rounded-2xl bg-sand-100 p-4 text-sm">
                  <input type="checkbox" name="shared_with_upline" defaultChecked={existing?.shared_with_upline ?? false} className="mt-0.5 size-4 accent-navy-800" />
                  <span>
                    <span className="font-medium text-ink">Mit meiner Führungskraft teilen</span>
                    <span className="block text-muted">Ohne Haken bleibt diese Reflexion privat.</span>
                  </span>
                </label>
              </div>
              <FormActions>
                <SubmitButton>Festhalten</SubmitButton>
              </FormActions>
            </ActionForm>
          </Modal>
        </div>
      )}
    </div>
  );
}
