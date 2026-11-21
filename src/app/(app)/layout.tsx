import { signOut } from "@/app/(auth)/login/actions";
import { MobileBar, TopNav } from "@/components/nav";
import { getNavContext } from "@/lib/nav-context";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getNavContext();
  return (
    <div className="min-h-dvh bg-paper">
      <TopNav ctx={ctx} signOut={signOut} />
      <main className="overflow-x-clip px-5 pt-5 pb-28 sm:px-6 lg:pt-6 lg:pb-6">
        <div className="mx-auto max-w-[1120px]">{children}</div>
      </main>
      <MobileBar ctx={ctx} />
    </div>
  );
}
