"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { done, fail, getSession, type ActionResult } from "@/lib/auth";
import { firstError, formObject, zId, zOptDate, zOptId, zOptText, zText } from "@/lib/forms";

const refresh = () => {
  revalidatePath("/aufgaben");
  revalidatePath("/", "layout");
};

const schema = z.object({
  id: zOptId,
  title: zText(200),
  description: zOptText(1000),
  due_date: zOptDate,
  priority: z.enum(["hoch", "mittel", "niedrig"]),
  task_type_id: zOptId,
});

export async function saveTask(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const parsed = schema.safeParse(formObject(formData));
  if (!parsed.success) return fail(firstError(parsed.error));
  const { id, ...values } = parsed.data;
  const { error } = id
    ? await supabase.from("tasks").update(values).eq("id", id).eq("user_id", userId)
    : await supabase.from("tasks").insert({ ...values, user_id: userId });
  if (error) return fail("Die Aufgabe konnte nicht gespeichert werden.");
  refresh();
  return done();
}

export async function toggleTask(formData: FormData) {
  const { supabase, userId } = await getSession();
  const id = zId.safeParse(formData.get("id"));
  if (!id.success) return;
  const next = formData.get("done") === "1" ? "offen" : "erledigt";
  await supabase.from("tasks").update({ status: next }).eq("id", id.data).eq("user_id", userId);
  refresh();
}

export async function deleteTask(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { supabase, userId } = await getSession();
  const id = zId.safeParse(formData.get("id"));
  if (!id.success) return fail("Aufgabe nicht gefunden.");
  const { error } = await supabase.from("tasks").delete().eq("id", id.data).eq("user_id", userId);
  if (error) return fail("Die Aufgabe konnte nicht gelöscht werden.");
  refresh();
  return done();
}
