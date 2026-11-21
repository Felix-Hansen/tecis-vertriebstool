import { Check, Pencil, Plus, Sparkles, Zap } from "lucide-react";
import { ActionForm, FormActions, Modal, SubmitButton } from "@/components/forms";
import { Reveal } from "@/components/motion";
import { Badge, EmptyState, Field, Input, PageHeader, Select, Tabs, Textarea } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { getConfig } from "@/lib/data";
import { addDays, formatDate, todayISO, weekStart } from "@/lib/dates";
import type { Tables } from "@/lib/supabase/database.types";
import { deleteTask, saveTask, toggleTask } from "./actions";

export const metadata = { title: "Aufgaben" };

type Task = Tables<"tasks">;
type TaskType = Tables<"task_types">;

function TaskForm({ task, types }: { task?: Task; types: TaskType[] }) {
  return (
    <>
      <ActionForm action={saveTask}>
        {task && <input type="hidden" name="id" value={task.id} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Was ist zu tun?" className="sm:col-span-2">
            <Input name="title" required maxLength={200} defaultValue={task?.title} placeholder="z. B. Unterlagen bei K-2041 nachfordern" />
          </Field>
          <Field label="Fällig am">
            <Input name="due_date" type="date" defaultValue={task?.due_date ?? ""} />
          </Field>
          <Field label="Priorität">
            <Select name="priority" defaultValue={task?.priority ?? "mittel"}>
              <option value="hoch">Hoch</option>
              <option value="mittel">Mittel</option>
              <option value="niedrig">Niedrig</option>
            </Select>
          </Field>
          <Field label="Art" className="sm:col-span-2">
            <Select name="task_type_id" defaultValue={task?.task_type_id ?? ""}>
              <option value="">Allgemein</option>
              {types
                .filter((t) => t.is_active || t.id === task?.task_type_id)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Notiz" className="sm:col-span-2">
            <Textarea name="description" rows={2} defaultValue={task?.description ?? ""} />
          </Field>
        </div>
        <FormActions>
          <SubmitButton>{task ? "Speichern" : "Aufgabe anlegen"}</SubmitButton>
        </FormActions>
      </ActionForm>
      {task && (
        <ActionForm action={deleteTask} className="mt-6 border-t border-line pt-5">
          <input type="hidden" name="id" value={task.id} />
          <SubmitButton variant="danger" size="sm">
            Aufgabe löschen
          </SubmitButton>
        </ActionForm>
      )}
    </>
  );
}

export default async function AufgabenPage({ searchParams }: { searchParams: Promise<{ ansicht?: string }> }) {
  const { ansicht } = await searchParams;
  const view = ansicht === "erledigt" ? "erledigt" : "offen";
  const { supabase, userId } = await getSession();
  const { taskTypes } = await getConfig();
  const today = todayISO();
  const endOfWeek = addDays(weekStart(today), 6);

  const [openRes, doneRes] = await Promise.all([
    supabase.from("tasks").select("*").eq("user_id", userId).neq("status", "erledigt").order("due_date", { ascending: true, nullsFirst: false }).limit(300),
    view === "erledigt"
      ? supabase.from("tasks").select("*").eq("user_id", userId).eq("status", "erledigt").order("done_at", { ascending: false }).limit(50)
      : Promise.resolve({ data: [] as Task[] }),
  ]);
  const open = openRes.data ?? [];
  const groups =
    view === "offen"
      ? [
          { title: "Überfällig", tone: "bad" as const, tasks: open.filter((t) => t.due_date && t.due_date < today) },
          { title: "Heute", tone: "warn" as const, tasks: open.filter((t) => t.due_date === today) },
          { title: "Diese Woche", tone: "sky" as const, tasks: open.filter((t) => t.due_date && t.due_date > today && t.due_date <= endOfWeek) },
          { title: "Später", tone: "neutral" as const, tasks: open.filter((t) => !t.due_date || t.due_date > endOfWeek) },
        ].filter((g) => g.tasks.length)
      : [{ title: "Zuletzt erledigt", tone: "good" as const, tasks: doneRes.data ?? [] }].filter((g) => g.tasks.length);

  const newTask = (
    <Modal
      trigger={
        <>
          <Plus className="size-4" /> Neue Aufgabe
        </>
      }
      title="Neue Aufgabe"
    >
      <TaskForm types={taskTypes} />
    </Modal>
  );

  return (
    <div>
      <PageHeader eyebrow="Nichts bleibt liegen" title="Aufgaben" lead="Eigene Aufgaben, Wiedervorlagen und alles, was aus deinen Vorgängen entsteht." actions={newTask} />
      <Tabs
        active={view}
        items={[
          { key: "offen", label: "Offen", href: "/aufgaben", count: open.length },
          { key: "erledigt", label: "Erledigt", href: "/aufgaben?ansicht=erledigt" },
        ]}
      />

      {groups.length === 0 && (
        <EmptyState
          icon={<Check className="size-5" />}
          title={view === "offen" ? "Alles erledigt" : "Noch nichts abgehakt"}
          text={view === "offen" ? "Keine offenen Aufgaben. Zeit für den nächsten Kontakt." : undefined}
          action={view === "offen" ? newTask : undefined}
        />
      )}

      <div className="space-y-12">
        {groups.map((group) => (
          <section key={group.title}>
            <Reveal>
              <h2 className="font-display mb-4 flex items-center gap-3 text-2xl text-navy-800">
                {group.title} <Badge tone={group.tone}>{group.tasks.length}</Badge>
              </h2>
            </Reveal>
            <ul className="space-y-2.5">
              {group.tasks.map((task, i) => {
                const isDone = task.status === "erledigt";
                return (
                  <Reveal key={task.id} as="li" delay={Math.min(i, 8) * 40}>
                    <div className="flex items-center gap-4 rounded-3xl bg-surface p-4 pl-5">
                      <form action={toggleTask}>
                        <input type="hidden" name="id" value={task.id} />
                        <input type="hidden" name="done" value={isDone ? "1" : "0"} />
                        <button
                          type="submit"
                          aria-label={isDone ? "Wieder öffnen" : "Als erledigt markieren"}
                          className={`flex size-7 items-center justify-center rounded-full border-2 transition-all duration-300 active:scale-90 ${
                            isDone ? "border-good bg-good text-white" : "border-sand-500 text-transparent hover:border-sky-500 hover:text-sky-500"
                          }`}
                        >
                          <Check className="size-4" strokeWidth={3} />
                        </button>
                      </form>
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-[17px] ${isDone ? "text-muted line-through" : "font-medium text-ink"}`}>{task.title}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted">
                          {task.due_date && <span>fällig {formatDate(task.due_date)}</span>}
                          {task.source === "auto" && (
                            <span className="flex items-center gap-1">
                              <Zap className="size-3.5" /> automatisch aus Vorgang
                            </span>
                          )}
                          {task.source === "checkin" && (
                            <span className="flex items-center gap-1">
                              <Sparkles className="size-3.5" /> aus deiner Reflexion
                            </span>
                          )}
                        </p>
                      </div>
                      {task.priority === "hoch" && !isDone && <Badge tone="bad">Hoch</Badge>}
                      <Modal
                        trigger={<Pencil className="size-4" />}
                        ariaLabel="Aufgabe bearbeiten"
                        title="Aufgabe bearbeiten"
                        variant="bare"
                        triggerClassName="flex size-9 items-center justify-center rounded-full text-faint transition-colors hover:bg-sand-200 hover:text-ink"
                      >
                        <TaskForm task={task} types={taskTypes} />
                      </Modal>
                    </div>
                  </Reveal>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
