// Team-Struktur: Ist-Bereiche auf eine Ziel-Struktur abbilden und die Marge (Differenzprovision) rechnen.
// Reine Rechenfunktionen ohne Datenbankzugriff – laufen auf dem Server und im Browser.
// Die Regeln (Sollvolumen, 40/70(/90), Provisionssätze) kommen aus den Karrierestufen.

export type StructArea = {
  key: string;
  label: string;
  /** Eigenes Geschäft der Person (zählt als eigener Bereich) */
  own: boolean;
  /** Provisionssatz der direkt zugeordneten Person in ‰ (bei own: nicht relevant) */
  rate: number;
  levelName: string | null;
  /** Abgerechnetes Netto-Volumen im Bewertungszeitraum */
  volume: number;
  /** Davon für die Beförderung gewertet (nach Bereichsregel) */
  counted: number;
};

export type StructTarget = {
  name: string;
  rate: number;
  reqTeam: number | null;
  reqOwn: number | null;
  caps: number[];
};

export type Slot = {
  key: string;
  label: string;
  hint: string;
  target: number;
  areas: StructArea[];
  counted: number;
  missing: number;
};

const RANK = ["1. Bereich", "2. Bereich", "3. Bereich", "4. Bereich"];

/**
 * Eine Beispiel-Struktur, die die Bereichsregel erfüllt: Bei 40/70 sind das 40 % + 30 % + 30 %,
 * bei 40/70/90 entsprechend 40 % + 30 % + 20 % + 10 %. Die vorhandenen Bereiche werden nach Größe
 * zugeordnet; alles Weitere landet im letzten Feld.
 */
export function buildSlots(areas: StructArea[], target: StructTarget): Slot[] {
  const required = target.reqTeam;
  if (!required) return [];
  const sorted = [...areas].sort((a, b) => b.counted - a.counted);
  const caps = target.caps;
  if (!caps.length) {
    const counted = sorted.reduce((s, a) => s + a.counted, 0);
    return [{ key: "team", label: "Team gesamt", hint: "keine Bereichsregel", target: required, areas: sorted, counted, missing: Math.max(0, required - counted) }];
  }
  const slots: Slot[] = caps.map((cap, i) => {
    const share = cap - (caps[i - 1] ?? 0);
    const area = sorted[i];
    const slotTarget = (required * share) / 100;
    const counted = Math.min(area?.counted ?? 0, slotTarget);
    return {
      key: `slot-${i}`,
      label: RANK[i] ?? `Bereich ${i + 1}`,
      hint: i === 0 ? `stärkster, max. ${share} %` : `bis ${share} %`,
      target: slotTarget,
      areas: area ? [area] : [],
      counted,
      missing: Math.max(0, slotTarget - counted),
    };
  });
  const restShare = 100 - (caps.at(-1) ?? 0);
  if (restShare > 0) {
    const rest = sorted.slice(caps.length);
    const slotTarget = (required * restShare) / 100;
    const counted = Math.min(rest.reduce((s, a) => s + a.counted, 0), slotTarget);
    slots.push({
      key: "rest",
      label: "Weitere",
      hint: `mindestens ${restShare} %`,
      target: slotTarget,
      areas: rest,
      counted,
      missing: Math.max(0, slotTarget - counted),
    });
  }
  return slots;
}

export type Income = { own: number; margin: number; total: number };

/** Monatliche Provision: eigenes Volumen × eigener Satz + Marge auf jede direkte Linie. */
export function income(rate: number, ownMonthly: number, lines: { volume: number; rate: number }[]): Income {
  const own = (ownMonthly * rate) / 1000;
  const margin = lines.reduce((s, l) => s + (l.volume * Math.max(0, rate - l.rate)) / 1000, 0);
  return { own, margin, total: own + margin };
}

/**
 * Monatliche Volumina der Ziel-Struktur: Jeder Bereich erreicht mindestens sein Feld.
 * Fehlendes Volumen in einem besetzten Feld kommt über die vorhandene Linie (bzw. das eigene Geschäft),
 * in offenen Feldern über neue Partner mit dem angenommenen Satz.
 */
export function targetLines(slots: Slot[], months: number, newPartnerRate: number): { ownMonthly: number; lines: { volume: number; rate: number }[] } {
  let ownMonthly = 0;
  const lines: { volume: number; rate: number }[] = [];
  for (const slot of slots) {
    const existing = slot.areas.reduce((s, a) => s + a.volume, 0);
    const extra = Math.max(0, slot.target - existing) / months;
    for (const a of slot.areas) {
      if (a.own) ownMonthly += a.volume / months;
      else lines.push({ volume: a.volume / months, rate: a.rate });
    }
    if (extra > 0) {
      const only = slot.areas.length === 1 ? slot.areas[0]! : null;
      if (only?.own) ownMonthly += extra; // mehr eigenes Geschäft
      else lines.push({ volume: extra, rate: only ? only.rate : newPartnerRate }); // bestehende Linie wächst, sonst neue Partner
    }
  }
  return { ownMonthly, lines };
}

export const partnersFor = (missingVolume: number, months: number, perPartnerMonthly: number) =>
  missingVolume > 0 && perPartnerMonthly > 0 ? Math.ceil(missingVolume / (perPartnerMonthly * months)) : 0;
