// Datumslogik auf ISO-Strings (YYYY-MM-DD), unabhängig von der Server-Zeitzone.
// "Heute" ist immer der Kalendertag in Deutschland.

const TZ = "Europe/Berlin";

export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

/** Aktuelle Stunde in Deutschland (0–23) */
export function currentHour(now = new Date()): number {
  // en-GB statt de-DE: Im Deutschen kommt „09 Uhr" zurück, was sich nicht als Zahl lesen lässt.
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: TZ }).format(now));
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, n: number): string {
  const d = parseISO(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toISO(d);
}

export function monthStart(iso: string): string {
  return iso.slice(0, 7) + "-01";
}

export function addMonths(iso: string, n: number): string {
  const d = parseISO(monthStart(iso));
  d.setUTCMonth(d.getUTCMonth() + n);
  return toISO(d);
}

export function monthEnd(iso: string): string {
  return addDays(addMonths(iso, 1), -1);
}

/** Montag der Woche */
export function weekStart(iso: string): string {
  const d = parseISO(iso);
  const dow = (d.getUTCDay() + 6) % 7;
  return addDays(iso, -dow);
}

/** 1 = Montag … 7 = Sonntag */
export function isoWeekday(iso: string): number {
  return ((parseISO(iso).getUTCDay() + 6) % 7) + 1;
}

export function isoWeekNumber(iso: string): number {
  const d = parseISO(iso);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart) / 86400000 + 1) / 7);
}

export function daysBetween(fromISO: string, toISODate: string): number {
  return Math.round((parseISO(toISODate).getTime() - parseISO(fromISO).getTime()) / 86400000);
}

export function monthsBetween(fromISO: string, toISODate: string): number {
  const a = parseISO(fromISO);
  const b = parseISO(toISODate);
  return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
}

/** Anteil des Monats, der am Stichtag bereits vergangen ist (0–1) */
export function monthProgress(today: string): number {
  const start = monthStart(today);
  const total = daysBetween(start, addMonths(start, 1));
  return Math.min(1, (daysBetween(start, today) + 1) / total);
}

const fmt = (opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("de-DE", { timeZone: "UTC", ...opts });

export const formatDate = (iso: string | null | undefined) =>
  iso ? fmt({ day: "2-digit", month: "2-digit", year: "numeric" }).format(parseISO(iso)) : "–";

export const formatDayShort = (iso: string) =>
  fmt({ weekday: "short", day: "numeric", month: "short" }).format(parseISO(iso));

export const formatDayLong = (iso: string) =>
  fmt({ weekday: "long", day: "numeric", month: "long" }).format(parseISO(iso));

export const monthLabel = (iso: string) => fmt({ month: "long", year: "numeric" }).format(parseISO(iso));

export const monthShort = (iso: string) => fmt({ month: "short" }).format(parseISO(iso)).replace(".", "");

export const monthYearShort = (iso: string) =>
  fmt({ month: "short", year: "2-digit" }).format(parseISO(iso));

export function weekLabel(weekStartISO: string): string {
  const end = addDays(weekStartISO, 6);
  const a = fmt({ day: "numeric", month: "short" }).format(parseISO(weekStartISO));
  const b = fmt({ day: "numeric", month: "short" }).format(parseISO(end));
  return `KW ${isoWeekNumber(weekStartISO)} · ${a} – ${b}`;
}
