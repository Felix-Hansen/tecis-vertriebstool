"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import {
  CalendarRange,
  CheckSquare,
  Compass,
  Layers,
  LogOut,
  Menu,
  Star,
} from "lucide-react";
import { Wordmark } from "@/components/brand";
import { Avatar } from "@/components/ui";

export type NavContext = {
  name: string;
  levelName: string;
  hasTeam: boolean;
  isAdmin: boolean;
  northStar: string | null;
  openTasks: number;
};

const items = (ctx: NavContext) =>
  [
    { href: "/", label: "Heute", show: true },
    { href: "/vision", label: "Vision", show: true },
    { href: "/karriere", label: "Mein Weg", show: true },
    { href: "/planung", label: "Planung", show: true },
    { href: "/vorgaenge", label: "Vorgänge", show: true },
    { href: "/aufgaben", label: "Aufgaben", show: true, badge: ctx.openTasks },
    { href: "/team", label: "Team", show: ctx.hasTeam },
    { href: "/admin", label: "Administration", show: ctx.isAdmin },
  ].filter((i) => i.show);

const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

/** Schlanke Glasleiste oben – Inhalte stehen im Mittelpunkt, die Navigation tritt zurück. */
export function TopNav({ ctx, signOut }: { ctx: NavContext; signOut: () => Promise<void> }) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-black/5 bg-white/75 backdrop-blur-2xl backdrop-saturate-150">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-4 px-5 sm:px-6">
        <Link href="/" aria-label="Startseite" className="shrink-0">
          <Wordmark />
        </Link>

        <nav className="hidden flex-1 items-center justify-center gap-1 lg:flex" aria-label="Hauptnavigation">
          {items(ctx).map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "relative rounded-full px-2.5 py-1.5 text-[13px] whitespace-nowrap transition-colors duration-300",
                  active ? "font-semibold text-navy-800" : "text-ink/70 hover:text-ink",
                )}
              >
                {item.label}
                {item.badge ? (
                  <span className="tabular ml-1.5 rounded-full bg-sand-200 px-1.5 py-0.5 text-[11px] font-medium text-ink/70">
                    {item.badge}
                  </span>
                ) : null}
                {active && <span className="absolute inset-x-3 -bottom-[11px] h-0.5 rounded-full bg-navy-800" />}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          {ctx.northStar && pathname !== "/" && (
            <Link
              href="/vision"
              title={`Mein Warum: ${ctx.northStar}`}
              className="mr-1 hidden max-w-44 shrink items-center gap-1.5 rounded-full bg-navy-800 px-3 py-1.5 text-xs text-white min-[1300px]:flex"
            >
              <Star className="size-3 shrink-0 fill-lime-500 text-lime-500" />
              <span className="truncate">{ctx.northStar}</span>
            </Link>
          )}
          <Link
            href="/profil"
            title="Profil und Einstellungen"
            className="flex items-center gap-2.5 rounded-full py-1 pr-1 pl-1 transition-colors hover:bg-black/5 sm:pr-3"
          >
            <Avatar name={ctx.name} size="sm" />
            <span className="hidden text-left leading-tight whitespace-nowrap sm:block">
              <span className="block text-[13px] font-medium text-ink">{ctx.name}</span>
              <span className="block text-[11px] text-muted">{ctx.levelName}</span>
            </span>
          </Link>
          <form action={signOut} className="hidden lg:block">
            <button
              type="submit"
              aria-label="Abmelden"
              title="Abmelden"
              className="flex size-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-black/5 hover:text-ink"
            >
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

export function MobileBar({ ctx }: { ctx: NavContext }) {
  const pathname = usePathname();
  const primary = [
    { href: "/", label: "Heute", icon: Compass },
    { href: "/planung", label: "Planung", icon: CalendarRange },
    { href: "/vorgaenge", label: "Vorgänge", icon: Layers },
    { href: "/aufgaben", label: "Aufgaben", icon: CheckSquare, badge: ctx.openTasks },
    { href: "/mehr", label: "Mehr", icon: Menu },
  ];
  const moreActive = ["/mehr", "/vision", "/karriere", "/team", "/admin", "/profil"].some((p) => pathname.startsWith(p));
  return (
    <nav
      aria-label="Hauptnavigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-white/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl backdrop-saturate-150 lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-between px-2">
        {primary.map((item) => {
          const active = item.href === "/mehr" ? moreActive : isActive(pathname, item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition-colors",
                  active ? "text-sky-500" : "text-faint",
                )}
              >
                <item.icon className="size-6" strokeWidth={active ? 2.2 : 1.8} />
                {item.label}
                {item.badge ? (
                  <span className="tabular absolute top-1 right-[24%] rounded-full bg-navy-800 px-1.5 text-[10px] leading-4 text-white">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
