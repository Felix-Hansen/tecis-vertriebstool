import { PathArt, Wordmark } from "@/components/brand";

/** Gemeinsamer Rahmen für Anmeldung und Passwort-Hilfe: links die Idee, rechts das Formular. */
export function AuthShell({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Linke Seite: die Idee in einem Bild */}
      <section className="relative hidden overflow-hidden bg-navy-800 text-white lg:flex lg:flex-col lg:justify-between lg:p-14">
        <div className="pointer-events-none absolute -top-40 -right-40 size-[38rem] animate-drift rounded-full bg-sky-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-52 -left-32 size-[34rem] animate-drift rounded-full bg-lime-500/10 blur-3xl [animation-delay:-6s]" />
        <Wordmark onNavy className="relative animate-fade [&_img]:h-7" />
        <PathArt className="pointer-events-none absolute top-1/2 left-1/2 w-[30rem] max-w-[75%] -translate-x-1/2 -translate-y-[70%] overflow-visible" />
        <div className="relative max-w-xl">
          <h1 className="animate-rise font-display text-6xl leading-[1.02] xl:text-7xl [animation-delay:200ms]">
            Dein Warum.
            <br />
            Dein Weg.
            <br />
            <span className="text-lime-500">Dein Tempo.</span>
          </h1>
          <p className="mt-6 max-w-md animate-rise text-lg leading-relaxed text-white/75 [animation-delay:400ms]">
            Verbinde, was dir im Leben wichtig ist, mit einem klaren Plan für diesen Monat und diese Woche.
          </p>
        </div>
      </section>

      {/* Rechte Seite: Anmeldung */}
      <section className="flex flex-col justify-center bg-surface px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <Wordmark className="mb-12 animate-fade lg:hidden" />
          <div className="animate-rise">
            <h2 className="font-display text-4xl text-navy-800 sm:text-5xl">{title}</h2>
            <p className="mt-3 text-lg font-medium text-muted">{intro}</p>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
