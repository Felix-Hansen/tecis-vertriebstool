const nf0 = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const eur0 = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

export const num = (n: number | null | undefined) => nf0.format(Math.round(Number(n ?? 0)));
export const dec1 = (n: number | null | undefined) => nf1.format(Number(n ?? 0));
export const dec2 = (n: number | null | undefined) => nf2.format(Number(n ?? 0));
export const eur = (n: number | null | undefined) => eur0.format(Number(n ?? 0));
export const eurExact = (n: number | null | undefined) => eur2.format(Number(n ?? 0));

/** 1.750.000 -> "1,75 Mio." · 350.000 -> "350 Tsd." */
export function compact(n: number | null | undefined): string {
  const v = Number(n ?? 0);
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${nf2.format(v / 1_000_000).replace(/,?0+$/, "")} Mio.`;
  if (abs >= 10_000) return `${nf0.format(v / 1000)} Tsd.`;
  return nf0.format(v);
}

export const pct = (ratio: number) => `${Math.round(ratio * 100)} %`;

export const promille = (rate: number | null | undefined) => `${nf1.format(Number(rate ?? 0))} ‰`;

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export const firstName = (name: string) => name.split(/\s+/)[0] ?? name;

export const clamp01 = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));
