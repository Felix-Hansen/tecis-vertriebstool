import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, Input } from "@/components/ui";
import { AuthShell } from "../auth-shell";
import { requestPasswordReset } from "./actions";

export const metadata = { title: "Passwort vergessen" };

export default function PasswortVergessenPage() {
  return (
    <AuthShell title="Passwort vergessen?" intro="Kein Problem. Wir schicken dir einen Link, mit dem du ein neues festlegst.">
      <ActionForm action={requestPasswordReset} className="mt-8 animate-rise space-y-4 [animation-delay:120ms]">
        <Field label="E-Mail-Adresse">
          <Input name="email" type="email" autoComplete="email" required placeholder="name@beispiel.de" />
        </Field>
        <SubmitButton size="lg" className="mt-2 w-full">
          Link anfordern
        </SubmitButton>
      </ActionForm>
      <p className="mt-6 animate-fade text-sm [animation-delay:300ms]">
        <Link href="/login" className="font-medium text-sky-500 hover:underline">
          Zurück zur Anmeldung
        </Link>
      </p>
    </AuthShell>
  );
}
