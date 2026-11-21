import Link from "next/link";
import { ChevronRight, LogOut, Route, Settings2, Sparkles, UserRound, UsersRound } from "lucide-react";
import { signOut } from "@/app/(auth)/login/actions";
import { PageHeader } from "@/components/ui";
import { getNavContext } from "@/lib/nav-context";

export const metadata = { title: "Mehr" };

export default async function MehrPage() {
  const ctx = await getNavContext();
  const links = [
    { href: "/vision", label: "Meine Vision", text: "Wofür du das alles machst", icon: Sparkles, show: true },
    { href: "/karriere", label: "Mein Weg", text: "Stufen, Meilensteine, nächste Schritte", icon: Route, show: true },
    { href: "/team", label: "Team", text: "Dein Team im Überblick", icon: UsersRound, show: ctx.hasTeam },
    { href: "/admin", label: "Administration", text: "Stufen, Personen, Stammdaten", icon: Settings2, show: ctx.isAdmin },
    { href: "/profil", label: "Profil", text: "Deine Angaben und Quoten", icon: UserRound, show: true },
  ].filter((l) => l.show);
  return (
    <div>
      <PageHeader title="Mehr" />
      <ul className="space-y-3">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="flex items-center gap-4 rounded-3xl bg-surface p-5 transition-transform duration-300 active:scale-[0.98]">
              <span className="flex size-11 items-center justify-center rounded-full bg-sand-100 text-navy-800">
                <link.icon className="size-5" />
              </span>
              <span className="flex-1">
                <span className="block text-lg font-semibold text-navy-800">{link.label}</span>
                <span className="block text-sm text-muted">{link.text}</span>
              </span>
              <ChevronRight className="size-5 text-faint" />
            </Link>
          </li>
        ))}
      </ul>
      <form action={signOut} className="mt-8">
        <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-3xl bg-surface p-5 text-[17px] font-medium text-bad">
          <LogOut className="size-5" /> Abmelden
        </button>
      </form>
    </div>
  );
}
