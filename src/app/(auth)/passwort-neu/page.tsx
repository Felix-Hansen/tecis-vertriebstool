import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, Input } from "@/components/ui";
import { AuthShell } from "../auth-shell";
import { setNewPassword } from "./actions";

export const metadata = { title: "Neues Passwort" };

export default async function PasswortNeuPage({ searchParams }: { searchParams: Promise<{ token_hash?: string | string[] }> }) {
  const { token_hash } = await searchParams;
  const valid = typeof token_hash === "string" && token_hash.length > 0;
  return (
    <AuthShell
      title="Neues Passwort"
      intro={valid ? "Wähle ein Passwort mit mindestens 10 Zeichen. Danach bist du direkt angemeldet." : "Dieser Link ist unvollständig. Bitte fordere einen neuen an."}
    >
      {valid && (
        <ActionForm action={setNewPassword} className="mt-8 animate-rise space-y-4 [animation-delay:120ms]">
          <input type="hidden" name="token_hash" value={token_hash} />
          <Field label="Neues Passwort" hint="Mindestens 10 Zeichen.">
            <Input name="password" type="password" autoComplete="new-password" required minLength={10} />
          </Field>
          <Field label="Wiederholen">
            <Input name="password_repeat" type="password" autoComplete="new-password" required minLength={10} />
          </Field>
          <SubmitButton size="lg" className="mt-2 w-full">
            Passwort speichern
          </SubmitButton>
        </ActionForm>
      )}
      <p className="mt-6 animate-fade text-sm [animation-delay:300ms]">
        <Link href="/passwort-vergessen" className="font-medium text-sky-500 hover:underline">
          Neuen Link anfordern
        </Link>
      </p>
    </AuthShell>
  );
}
