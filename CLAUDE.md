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
- Die tecis-Wortmarke (von den Auftraggebern geliefert) steht in Navigation und Login: `public/brand/`.
  Blau auf Weiß, Weiß auf tecis Blau. Freigabe durch das Brandmanagement ist Sache der Auftraggeber.

## Technik

- Next.js 16 App Router ohne `cacheComponents`; Sitzung über `getSession()` aus `src/lib/auth.ts` in jeder
  Seite und Server-Aktion. `src/proxy.ts` ist nur die erste Prüfung.
- Supabase mit Row Level Security auf allen Tabellen. Hilfsfunktionen im Schema `private`.
  Service-Client (`createAdminClient`) nur in `admin/actions.ts` nach `requireAdmin()`.
- Nach Schemaänderungen: neue Migration anlegen, `npx supabase db reset`, dann
  `npx supabase gen types typescript --local > src/lib/supabase/database.types.ts`.
- Neue Enum-Werte brauchen eine eigene Migration vor ihrer ersten Verwendung.

## Dashboard statt Scrollseite

Wunsch der Auftraggeber: Jede Seite ist eine Übersicht, die möglichst ohne Scrollen auf einen
Laptop-Bildschirm passt (getestet bis 1536×730). Die Startseite zeigt die Kette großes Ziel → Monat →
Termine → diese Woche samt Rechenweg ("Warum?"). Lange Inhalte gehören in Reiter (`Tabs`), Formulare in
Dialoge (`Modal`). Keine Zoom-/Glas-Effekte über Fotos (führte zu Flackern).

## Bewegung und Struktur

- Kacheln fliegen beim Öffnen gestaffelt ein (`animate-rise`, `animate-fly-left/right`, Füllmodus
  `backwards`) und reagieren auf den Mauszeiger (Klasse `tile`, wächst über die Eigenschaft `scale`).
  `Card` bekommt `tile` automatisch; Tabellen-Karten (`p-0`) bleiben ruhig.
- „Mein Weg → Struktur & Marge": Ist- und Soll-Organigramm für die nächste Position
  (`src/lib/structure.ts`, `karriere/structure.tsx`), verknüpft mit dem Rechner „Was ändert die Position?"
  (eigenes Geschäft + Marge = Differenz zum Satz der direkten Linie). Annahmen für neue Partner sind einstellbar.

## Startseite und Zielbilder

- Ganz oben stehen das Ziel als großes Foto und daneben die **Terminlage** (Ziel/Ist an Terminen für diese
  und die kommende Woche, `src/lib/terminlage.ts`, `src/components/terminlage-panel.tsx`). Rückmeldung
  sofort: läuft / fast / nicht auf Kurs, dann der Engpass-Dialog mit selbst gewählten nächsten Schritten.
  Die Auftraggeber wollen genau das „als Erstes" und ohne Verschachtelung.
- Ziele brauchen echte, emotionale Fotos. Galerie: `public/vision` + `src/lib/gallery.ts` (Unsplash-Fotos
  über picsum.photos; die Umgebung erlaubt diese beiden Adressen). Abstrakte Motive kamen nicht gut an.

## Feedback-Schleife

Die Auftraggeber können die App erst nach dem Hosting selbst anklicken. Bis dahin (und für schnelle
Abstimmungen) nach sichtbaren Änderungen `node scripts/vorschau.cjs` ausführen und die Datei
`vorschau/kompass-vorschau.html` schicken: eine klickbare Momentaufnahme aller Seiten in einer Datei.

Am bequemsten sehen sie die Vorschau als veröffentlichte Seite direkt in Claude:
`node scripts/vorschau-artifact.cjs` wandelt die Datei um (ohne Dokumentgerüst und ohne tecis-Wortmarke),
danach auf https://claude.ai/artifact/LNjcySQY2WjFZCqTu2KPot neu veröffentlichen (dieselbe Adresse behalten).

Begriffe aus ihrem System: Termine heißen S1, S2, S3, Service (SV), Recruiting (RC); je Person gibt es dort
„Umsatz / Prognose / Zielwert" und „Gem. Volumen" (gemeldetes Volumen). Echte Namen und Vermittlernummern
aus Screenshots gehören nie ins Repository.

## Arbeiten in der Cloud-Sitzung

- Docker-Dienst starten: `dockerd` im Hintergrund, dann `npx supabase start -x realtime,imgproxy,edge-runtime,logflare,vector,supavisor,postgres-meta,studio,mailpit`.
- `.env.local` aus `npx supabase status -o env` befüllen (`PUBLISHABLE_KEY`, `SECRET_KEY`), dazu `NEXT_PUBLIC_DEMO=1`.
- Der Dev-Server übernimmt Änderungen an `src/app/globals.css` nicht zuverlässig: neu starten und `.next/dev` löschen.
- Nach `supabase db reset` einige Sekunden warten, bevor die Anmeldung wieder funktioniert.
- Prüfen vor jedem Commit: `npx tsc --noEmit`, `npx eslint src`, `supabase/tests/rls_test.sql`, `npx next build`.
