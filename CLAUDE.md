# Kompass – Projektnotizen für Claude

@AGENTS.md

## Worum es geht

Vertriebs- und Entwicklungsplattform für ein Team selbstständiger Vertriebspartner der tecis
Finanzdienstleistungen AG (Firmenname mit **c**). Auftraggeber: ein Vertriebspartner und seine Führungskraft.
Beide sind keine Entwickler: Antworten auf Deutsch, in Alltagssprache, Du-Form.
Konzept, Entscheidungen, Vereinfachungen und Roadmap stehen in `docs/KONZEPT.md` – zuerst dort nachlesen.

## Leitplanken des Produkts

- Kette: persönliches Warum → Zielposition → Monat → Woche. Die Startseite zeigt nur Ziel und Erreichtes.
- **Erreicht = gemeldet.** Stationen eines Vorgangs: geplant → gemeldet → eingereicht → abgerechnet.
  Eingereicht/abgerechnet sind Detail (Unterseite Vorgänge); Beförderung rechnet mit abgerechnetem Volumen.
- Keine Kontrollinstanz: Fragen statt Anweisungen, keine Ranglisten, keine Einkommensversprechen
  (Rechenbeispiele immer als unverbindlich kennzeichnen).
- Vision und Reflexionen sind privat, bis die Person sie teilt. Auch Admins sehen sie nicht.
- Führungskräfte lesen die Daten ihrer Downline, ändern sie aber nie.
- Geschäftsregeln gehören in Tabellen (Admin-Bereich), nicht in den Code. Karrierestufen stammen aus
  Vertriebspartnervertrag Anlage 5 (ab 01/2026).
- Kundendaten: nur Kürzel, keine Klarnamen. Demo-Daten sind frei erfunden.

## Gestaltung

- tecis-Farben (Blau `#00325b`, Himmelblau `#009ee3`, Limette `#d3d800`, Sand `#cbcdb9`), Schrift DM Sans.
- Stilvorgabe der Auftraggeber: **wie apple.com** – neutrales Weiß/Hellgrau, große serifenlose Headlines,
  flache Kacheln, viel Weißraum, Inhalte blenden beim Scrollen ein. Ausdrücklich **nicht** warm/cremefarben
  mit Serifen. Schlicht und aufgeräumt, nichts überladen.
- Bausteine in `src/components/ui.tsx`, Animationen in `src/components/motion.tsx` (`Reveal`, `CountUp`).
- Das tecis-Logo ist bewusst nicht eingebaut (Freigabe offen).

## Technik

- Next.js 16 App Router ohne `cacheComponents`; Sitzung über `getSession()` aus `src/lib/auth.ts` in jeder
  Seite und Server-Aktion. `src/proxy.ts` ist nur die erste Prüfung.
- Supabase mit Row Level Security auf allen Tabellen. Hilfsfunktionen im Schema `private`.
  Service-Client (`createAdminClient`) nur in `admin/actions.ts` nach `requireAdmin()`.
- Nach Schemaänderungen: neue Migration anlegen, `npx supabase db reset`, dann
  `npx supabase gen types typescript --local > src/lib/supabase/database.types.ts`.
- Neue Enum-Werte brauchen eine eigene Migration vor ihrer ersten Verwendung.

## Arbeiten in der Cloud-Sitzung

- Docker-Dienst starten: `dockerd` im Hintergrund, dann `npx supabase start -x realtime,imgproxy,edge-runtime,logflare,vector,supavisor,postgres-meta,studio,mailpit`.
- `.env.local` aus `npx supabase status -o env` befüllen (`PUBLISHABLE_KEY`, `SECRET_KEY`), dazu `NEXT_PUBLIC_DEMO=1`.
- Der Dev-Server übernimmt Änderungen an `src/app/globals.css` nicht zuverlässig: neu starten und `.next/dev` löschen.
- Nach `supabase db reset` einige Sekunden warten, bevor die Anmeldung wieder funktioniert.
- Prüfen vor jedem Commit: `npx tsc --noEmit`, `npx eslint src`, `supabase/tests/rls_test.sql`, `npx next build`.
