# Kompass

Persönliche Entwicklungsplattform für Vertriebspartner: **Mein Warum → meine Zielposition → mein Monat →
meine Woche.** Mit Team-Cockpit für Führungskräfte und Administration der Karrierestufen.

Konzept, Architektur und Roadmap: [`docs/KONZEPT.md`](docs/KONZEPT.md)

## Technik

Next.js 16 · React 19 · TypeScript · Tailwind 4 · Supabase (PostgreSQL, Auth, Storage) · Vercel

## Lokal starten

Voraussetzungen: Node 22, Docker.

```bash
npm install
```

```bash
npx supabase start
```

```bash
npx supabase db reset
```

`db reset` spielt alle Migrationen und die Demo-Daten (`supabase/seed.sql`, erfundene Personen) ein.
Danach die Zugangsdaten aus `npx supabase status` in `.env.local` eintragen (Vorlage: `.env.example`) und:

```bash
npm run dev
```

Demo-Zugänge (Passwort `Kompass-Demo-2026`): `leitung@kompass.example` (Führungskraft + Admin),
`teamleiter@kompass.example`, `beraterin@kompass.example`, `trainee@kompass.example`.
Mit `NEXT_PUBLIC_DEMO=1` zeigt die Login-Seite diese Zugänge als Schaltflächen.

## Prüfen

```bash
npx tsc --noEmit
```

```bash
npx eslint src
```

```bash
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql
```

Der letzte Befehl prüft das Rechtekonzept (wer darf was sehen und ändern) gegen die Demo-Daten.

## Produktiv einrichten (Kurzfassung)

1. Supabase-Projekt in **Frankfurt (eu-central-1)** anlegen.
2. Migrationen aus `supabase/migrations` einspielen (**ohne** `seed.sql`, das sind nur Demo-Daten).
3. In Supabase unter Authentication die Selbstregistrierung ausschalten.
   Unter Authentication außerdem für „Passwort vergessen": Site URL auf die Adresse der App setzen, die Vorlage
   „Reset password" mit `supabase/templates/recovery.html` füllen und einen eigenen E-Mail-Versand (SMTP)
   eintragen. Der eingebaute Versand von Supabase ist nur zum Testen gedacht.
4. Projekt bei Vercel aus diesem Repository importieren und die drei Variablen aus `.env.example` setzen.
5. Ersten Administrator anlegen (siehe `docs/KONZEPT.md`, Roadmap Schritt 2 – wird beim Go-live gemeinsam gemacht).

Optional: `UNSPLASH_ACCESS_KEY` setzen, damit die Bildauswahl bei Zielen Fotovorschläge anbietet.

## Aufbau

```
src/app/(auth)/login      Anmeldung
src/app/(app)/…           Heute, Vision, Mein Weg, Planung, Vorgänge, Aufgaben, Team, Administration, Profil
src/lib/career.ts         Karrierelogik (Bewertungszeitraum, 40/70-Regel)
src/lib/funnel.ts         Rückwärtsrechnung vom Volumenziel zu Gesprächen
src/lib/auth.ts           Sitzungsprüfung für jede Seite und Aktion
supabase/migrations       Schema, Rechtekonzept (RLS), Stammdaten, Auswertungssichten
supabase/tests            Tests des Rechtekonzepts
```
