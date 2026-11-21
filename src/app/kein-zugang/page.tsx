import { signOut } from "@/app/(auth)/login/actions";
import { Button } from "@/components/ui";

export const metadata = { title: "Kein Zugang" };

export default function KeinZugang() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper p-6">
      <div className="max-w-md animate-rise text-center">
        <h1 className="font-display text-4xl text-navy-800">Dein Zugang ist noch nicht eingerichtet</h1>
        <p className="mt-4 leading-relaxed text-muted">
          Dein Konto existiert, ist aber noch keinem Team zugeordnet oder wurde deaktiviert. Bitte wende dich an
          deine Führungskraft oder die Administration.
        </p>
        <form action={signOut} className="mt-8">
          <Button variant="secondary">Abmelden</Button>
        </form>
      </div>
    </main>
  );
}
