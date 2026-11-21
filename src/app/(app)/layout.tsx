import { signOut } from "@/app/(auth)/login/actions";
import { MobileBar, TopNav } from "@/components/nav";
import { getNavContext } from "@/lib/nav-context";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getNavContext();
  return (
    <div className="min-h-dvh bg-paper">
      <TopNav ctx={ctx} signOut={signOut} />
      <main className="px-5 pt-10 pb-28 sm:px-6 sm:pt-14 lg:pt-20 lg:pb-24">
        <div className="mx-auto max-w-[1120px]">{children}</div>
      </main>
      <MobileBar ctx={ctx} />
    </div>
  );
}
