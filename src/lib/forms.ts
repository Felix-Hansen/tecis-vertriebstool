// Kleine Helfer, um FormData sauber in Werte zu übersetzen (Validierung per zod in den Aktionen).
import { z } from "zod";

// Fehlende und leere Felder gelten als "nicht angegeben".
const emptyToNull = (v: unknown) => (v === undefined || (typeof v === "string" && v.trim() === "") ? null : v);

/** Deutsche Zahleneingaben wie "1.250,50" oder "25000" */
const toNumber = (v: unknown) => {
  if (v === null || v === undefined) return v;
  if (typeof v === "number") return v;
  const s = String(v).trim();
  if (s === "") return null;
  const normalized = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/\.(?=\d{3}(\D|$))/g, "");
  const n = Number(normalized);
  return Number.isFinite(n) ? n : Number.NaN;
};

export const zText = (max = 200) => z.string().trim().min(1, "Bitte ausfüllen.").max(max);
export const zOptText = (max = 2000) => z.preprocess(emptyToNull, z.string().trim().max(max).nullable());
export const zNum = z.preprocess(toNumber, z.number({ message: "Bitte eine Zahl eingeben." }).min(0));
export const zOptNum = z.preprocess((v) => toNumber(emptyToNull(v)), z.number({ message: "Bitte eine Zahl eingeben." }).nullable());
export const zDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Bitte ein Datum wählen.");
export const zOptDate = z.preprocess(emptyToNull, zDate.nullable());
export const zOptId = z.preprocess(emptyToNull, z.string().uuid().nullable());
export const zId = z.string().uuid();
export const zBool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
/** <input type="month"> liefert YYYY-MM */
export const zMonth = z
  .string()
  .regex(/^\d{4}-\d{2}(-\d{2})?$/, "Bitte einen Monat wählen.")
  .transform((v) => v.slice(0, 7) + "-01");
export const zOptMonth = z.preprocess(emptyToNull, zMonth.nullable());

export function firstError(error: z.ZodError): string {
  const issue = error.issues[0];
  return issue ? issue.message : "Bitte prüfe deine Eingaben.";
}

export function formObject(formData: FormData): Record<string, FormDataEntryValue> {
  const out: Record<string, FormDataEntryValue> = {};
  for (const [k, v] of formData.entries()) if (!k.startsWith("$")) out[k] = v;
  return out;
}
