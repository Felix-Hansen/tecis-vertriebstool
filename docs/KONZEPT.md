# Kompass – Konzept, Architektur und Roadmap

Stand: 21.11.2026 · Prototyp v0.1 · Arbeitstitel „Kompass" (frei änderbar)

Grundlage: eure Anforderungen, Vertriebspartnervertrag Anlage 5 (Geschäftsplan ab 01/2026), Anlage 4
(Provisions- und Volumentabelle ab 07/2026), „Ihr Start bei tecis", „Ökonomie der Fairness" und das
Corporate Design Manual (Farben, Typografie, Logo).

## 1. Die Idee in einem Satz

Kompass verbindet, was einer Person im Leben wichtig ist, mit dem, was sie diese Woche tut:
**Mein Warum → meine Zielposition → mein Monat → meine Woche.**

## 2. Antworten auf eure acht Fragen

**1. Die stärkste Idee.** Die Richtung der Rechnung. Übliche Vertriebstools starten bei Kennzahlen und
enden bei Kontrolle. Kompass startet beim persönlichen Ziel und rechnet rückwärts bis zum Gespräch am
Dienstag. Dadurch wird aus „Ich muss 10 Zweitgespräche führen" ein „Das bringt mich meinem Zuhause mit
Garten näher". Das passt zur „Ökonomie der Fairness": Teilhabe und persönliche Entwicklung statt Druck.

**2. Was ich ergänzt habe bzw. ergänzen würde.**
- *Gemeldet als zentrale Erfolgsgröße* (euer Hinweis): geplant → **gemeldet** → eingereicht → abgerechnet.
  Auf der Startseite zählt nur Ziel und Gemeldetes; alles Weitere liegt in der Detailansicht.
- *Privatsphäre als Standard:* Vision und Reflexionen sind privat, bis die Person sie teilt. Selbst
  Administratoren sehen sie nicht. Ohne dieses Vertrauen schreibt niemand ehrliche Ziele hinein.
- *40/70(/90)-Regel sichtbar machen:* Die Bereichsregel wird ausgerechnet und erklärt. Das beantwortet die
  häufigste Führungsfrage: „Warum zählt mein Volumen nicht voll?"
- *Rechenbeispiel statt Einkommensversprechen:* immer mit eigenen Ist-Zahlen, immer als Beispiel markiert.
- Später: Terminkalender-Anbindung, Abrechnungsimport, Bestandsmodul, Erinnerungen, Entwicklungsgespräche
  mit Protokoll, KI-Coaching (siehe Roadmap).

**3. Schwachstellen und Risiken.**
- *Datenpflege:* Das Tool lebt von aktuellen Meldungen. Deshalb ist „Umsatz melden" ein einziger Dialog auf
  der Startseite und Aktivitäten sind Ein-Tipp-Zähler. Mittelfristig ersetzt der Abrechnungsimport Handarbeit.
- *Kontrollgefühl:* Sobald das Team es als Überwachung erlebt, werden Zahlen geschönt. Gegenmittel: private
  Vision, lesender (nie schreibender) Führungszugriff, Formulierungen als Fragen statt Bewertungen.
- *Regelkomplexität:* Der Geschäftsplan hat Sonderfälle (Überholung, Karrierewechsel, Qualitätsquote,
  Bestandspflege, Eigengeschäft). Kompass ist eine **Orientierung**; maßgeblich bleibt die Abrechnung.
  Vereinfachungen stehen in Abschnitt 6.
- *Datenschutz:* Kundendaten sind der heikelste Teil. Der Prototyp arbeitet mit Kundenkürzeln statt Namen.
- *Marke und Freigabe:* Ein Tool im tecis-Look mit Vertragsdaten sollte mit Brandmanagement bzw. Zentrale
  abgestimmt sein, bevor es breit ausgerollt wird.

**4. Architektur.** Siehe Abschnitt 3.

**5. Zwingend im MVP.** Login und Hierarchie, Vision mit Bild, Zielposition mit Rückwärtsrechnung, Monats-
und Wochenplan, Umsatz melden, Team-Cockpit (lesend), Administration der Stufen. Alles ist im Prototyp
enthalten. Bewusst *nicht* im MVP: Import, Bestand, Benachrichtigungen, KI.

**6. Motivation und Bindung.**
- Das Warum ist dauerhaft sichtbar (Startseite als Bild, Leiste auf allen anderen Seiten).
- Ein fester Rhythmus: Montag planen, Mittwoch prüfen, Freitag abschließen – jeweils 5 Minuten.
- Fragen statt Anweisungen; Maßnahmen formuliert die Person selbst, sie werden zu Aufgaben.
- Fortschritt von groß nach klein (Ziel, Monat, Woche), Erfolge zuerst, Abweichungen als Anlass zur Reflexion.
- Keine Ranglisten im Prototyp – bewusst. Vergleich motiviert wenige und demotiviert viele.

**7. Umsatz- und Abrechnungslogik.** Vier getrennte Zeitpunkte je Vorgang, nie vermischt:

| Dimension | Quelle | Monat |
|---|---|---|
| geplant | `deals.planned_volume` | `planned_month` |
| **gemeldet** (= erreicht) | `deals.reported_volume` | Monat von `reported_at` |
| eingereicht | `deals.submitted_volume` | Monat von `submitted_at` |
| abgerechnet | `settlements.volume` (mehrere Positionen je Vorgang, Storno negativ) | Monat von `settled_at` |

Ein Vorgang kann im Januar geplant, im Februar gemeldet und im August abgerechnet werden; jede Sicht zählt
ihn in ihrem eigenen Monat. Die Beförderungsauswertung nutzt ausschließlich abgerechnetes Netto-Volumen.

**8. Sichere Hierarchie.** Drei Schichten, von denen die unterste nicht umgangen werden kann:
1. *Datenbank (Row Level Security):* Jede Tabelle prüft bei jeder Abfrage, ob die Zeile zur Person, ihrer
   Downline oder (als Admin) ihrer Organisation gehört. Schreiben darf nur die Person selbst.
2. *Server:* Jede Seite und jede Aktion prüft die Sitzung; Admin-Aktionen zusätzlich die Admin-Berechtigung.
3. *Oberfläche:* zeigt nur an, was erlaubt ist – ist aber nie die Sicherheitsgrenze.
Trigger verhindern Selbstbeförderung, Selbst-Admin und Kreise in der Hierarchie. 25 automatische Tests
(`supabase/tests/rls_test.sql`) prüfen das bei jeder Änderung.

## 3. Technische Architektur

- **Next.js 16 (App Router), React 19, TypeScript, Tailwind 4** – Server Components, Server Actions.
- **Supabase**: PostgreSQL, Auth (E-Mail/Passwort, keine Selbstregistrierung), Storage (private Zielbilder).
- **Hosting**: Vercel (EU-Region), Supabase-Projekt in Frankfurt.
- Geschäftsregeln liegen in Tabellen (`career_levels`, `activity_types`, `product_categories`, `task_types`,
  Quoten) und sind im Admin-Bereich änderbar. Im Code steht nur die Rechenvorschrift (`src/lib/career.ts`,
  `src/lib/funnel.ts`).
- Mandantenfähig angelegt: jede Stammdatentabelle und jedes Profil hängt an `organizations`.
- Team-Auswertungen laufen über verdichtete Sichten (`v_*_monthly` usw.), damit sie mit der Teamgröße
  nicht an Zeilenlimits scheitern.
- Änderungsprotokoll (`audit_log`) per Datenbank-Trigger für Stammdaten, Profile, Vorgänge, Abrechnungen.

### Module

| Bereich | Inhalt | Status |
|---|---|---|
| Heute | Ziel als großes Foto, daneben die Terminlage (Ziel/Ist je Woche, Rückmeldung, Engpass-Dialog mit eigenen nächsten Schritten), Zielerreichung groß → klein, Umsatz melden | fertig |
| Vision | Ziele mit Bild (Galerie mit 59 Fotos je Lebensbereich, eigenes Foto, freie Fotosuche), Leitstern, Teilen | fertig, freie Suche braucht Schlüssel |
| Mein Weg | Karriere-V, Zielposition, Auswertung inkl. Bereichsregel, Rückwärtsrechnung, Ist-/Soll-Organigramm mit Marge und Partnerwachstum | fertig |
| Planung | Monatsplan mit Trichterrechnung, Wochenplan, Zähler, Reflexionsdialog | fertig |
| Vorgänge | Pipeline (geplant/gemeldet/eingereicht), Produktion, Abrechnung | fertig |
| Aufgaben | eigene, automatische (aus Vorgängen) und aus Reflexionen | fertig |
| Team | Kennzahlen, Bereiche, Beförderungen in Sicht, Unterstützungsbedarf, Einzelansicht | fertig |
| Administration | Karrierestufen, Personen, Stammdaten, Protokoll | fertig |
| Abrechnungsimport, Bestand, Erinnerungen, Berichte, Cross-Selling, KI-Coaching | | Phase 4 |

## 4. Rollen und Rechte

| Wer | sieht | darf ändern |
|---|---|---|
| Jede Person | eigene Daten, direkte Führungskraft (nur Profil) | eigene Daten |
| Führungskraft | zusätzlich alle direkt und indirekt Zugeordneten: Pläne, Zahlen, Vorgänge, Aufgaben; Vision und Reflexion **nur wenn geteilt** | nichts davon |
| Administrator | zusätzlich alle Profile und Geschäftsdaten der Organisation, Protokoll; **keine** privaten Visionen | Stammdaten, Stufen, Personen |

Ob jemand „Führungskraft" ist, ergibt sich aus der Zuordnung, nicht aus einem Schalter. Die granulare
Rechtematrix (z. B. Module je Stufe freischalten) ist für Phase 4 vorgesehen.

## 5. Gestaltung

- tecis Blau `#00325b`, Himmelblau `#009ee3`, Limette `#d3d800`, Sand `#cbcdb9`; Hausschrift DM Sans.
- Formensprache nach apple.com: viel Weißraum, große ruhige Headlines, flache Kacheln, Glas-Navigation,
  Inhalte blenden beim Scrollen ein, Zahlen zählen hoch. „Bewegung reduzieren" im System wird respektiert.
- Abweichung vom Manual: Headlines in DM Sans statt Tinos (euer Wunsch nach Apple-Anmutung). Mit einer Zeile
  in `globals.css` umstellbar.
- tecis-Wortmarke mit ® in Navigation und Login (Blau auf Weiß, Weiß auf Blau). Die Freigabe für den
  breiten Einsatz sollte mit dem Brandmanagement geklärt sein.

## 6. Bewusste Vereinfachungen im Prototyp

- Bewertungszeitraum auf Monatsebene (rollierend = laufender Monat plus fünf Vormonate).
- Nicht ausgewertet: Beförderungsquote Qualität, Überholung/Einholung, Karrierewechsel-Tabellen,
  Bestandspflege-Anteile, Ausschluss von Eigengeschäft, GM/DM-Sonderprovisionen, Sonderkriterien der
  obersten Profiberater-Stufen (werden als Hinweis angezeigt).
- Profiberater-Deckel (40 %) nur für direkt zugeordnete Profiberater-Linien.
- Differenzprovision im Rechenbeispiel vereinfacht über den Satz der direkt zugeordneten Person.
- Volumen wird eingegeben, nicht aus Beitrag und Laufzeit nach Anlage 4 berechnet (Volumenrechner: Phase 4).

## 7. Roadmap

1. **Jetzt:** Prototyp mit Demo-Daten ausprobieren, Rückmeldungen sammeln.
2. **Go-live Pilot (1–2 Wochen):** Supabase + Vercel einrichten, echte Konten für ein Pilotteam,
   Fotosuche aktivieren, Feinschliff nach Feedback. Passwort-zurücksetzen per E-Mail ist
   gebaut und braucht beim Go-live nur noch einen E-Mail-Versand (SMTP, siehe README).
3. **Phase 4a:** Abrechnungsimport (CSV/Excel zuerst, PDF danach) mit Vorschau, Dublettenprüfung, Freigabe.
4. **Phase 4b:** Erinnerungen (E-Mail, später Push) im Wochenrhythmus; Team-Wochenbericht.
5. **Phase 4c:** Bestandsprovision, Volumenrechner nach Anlage 4, Qualitätsquote, granulare Rechtematrix.
6. **Phase 4d:** KI-gestützter Reflexionsdialog (optional), Cross-Selling-Hinweise, Anmeldung per Microsoft.
7. **Phase 5:** Lasttests, Datenschutz-Folgenabschätzung, Auftragsverarbeitung, Betriebskonzept.

## 8. Offene Fragen (priorisiert, bitte einzeln)

1. **Was genau ist „gemeldet" bei euch?** Gibt es dafür ein offizielles System oder Formular, aus dem man
   später Daten übernehmen könnte – oder ist Kompass künftig der Ort der Meldung?
2. Wem soll das Tool gehören (Team, Direktion, Zentrale) und ist die Nutzung der Marke abgestimmt?
3. Sollen echte Kundennamen hinein oder bleibt es dauerhaft bei Kürzeln?
4. In welchem Format bekommt ihr Abrechnungen (PDF, Excel, CSV)? Ein anonymisiertes Beispiel wäre ideal.
5. Sollen Führungskräfte Aufgaben an Partner vergeben dürfen?
