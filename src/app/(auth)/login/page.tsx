import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Field, Input } from "@/components/ui";
import { AuthShell } from "../auth-shell";
import { signIn } from "./actions";
import { DemoLogins } from "./demo-logins";

export const metadata = { title: "Anmelden" };

export default function LoginPage() {
  const demo = process.env.NEXT_PUBLIC_DEMO === "1";
  return (
    <AuthShell title="Willkommen zurück" intro="Melde dich an, um bei deinem Plan weiterzumachen.">
      <ActionForm action={signIn} className="mt-8 animate-rise space-y-4 [animation-delay:120ms]">
        <Field label="E-Mail-Adresse">
          <Input name="email" type="email" autoComplete="email" required placeholder="name@beispiel.de" />
        </Field>
        <Field label="Passwort">
          <Input name="password" type="password" autoComplete="current-password" required />
        </Field>
        <SubmitButton size="lg" className="mt-2 w-full">
          Anmelden <ArrowRight className="size-4" />
        </SubmitButton>
      </ActionForm>

      <p className="mt-5 animate-fade text-sm [animation-delay:300ms]">
        <Link href="/passwort-vergessen" className="font-medium text-sky-500 hover:underline">
          Passwort vergessen?
        </Link>
      </p>
      <p className="mt-4 animate-fade text-sm leading-relaxed text-muted [animation-delay:300ms]">
        Noch kein Zugang? Konten werden von deiner Führungskraft oder der Administration angelegt.
      </p>

      {demo && <DemoLogins />}
    </AuthShell>
  );
}
