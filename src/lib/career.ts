// Karrierelogik: Wege zwischen Stufen, Bewertungszeitraum, Team-/Eigenvolumen inkl. 40/70(/90)-Regel.
// Alle Regeln kommen aus der Tabelle career_levels – hier steht nur die Rechenvorschrift.
// Vereinfachungen gegenüber dem Vertrag sind im Konzept (docs/KONZEPT.md) dokumentiert;
// maßgeblich ist immer die offizielle Abrechnung.

import type { Tables } from "@/lib/supabase/database.types";
import { addMonths, monthStart } from "@/lib/dates";

export type Level = Tables<"career_levels">;
export type Profile = Tables<"profiles">;
export type MonthlyVolume = { user_id: string; month: string; volume: number };

export const TRACK_LABEL: Record<Level["track"], string> = {
  qualifikation: "Qualifikation",
  berater: "Berater",
  fuehrung: "Führungskarriere",
  profi: "Profiberaterkarriere",
};

export function levelMap(levels: Level[]): Map<string, Level> {
  return new Map(levels.map((l) => [l.id, l]));
}

/** Stufen, die direkt auf die aktuelle folgen (nach dem Seniorberater sind es zwei). */
export function nextLevels(levels: Level[], currentId: string | null): Level[] {
  return levels
    .filter((l) => l.is_active && l.predecessor_id === currentId)
    .sort((a, b) => a.sort_order - b.sort_order);
}

/** Weg von der aktuellen Stufe (exklusiv) bis zum Ziel (inklusiv). Leer, wenn nicht erreichbar. */
export function pathTo(levels: Level[], currentId: string | null, targetId: string | null): Level[] {
  if (!targetId) return [];
  const byId = levelMap(levels);
  const path: Level[] = [];
  let cur = byId.get(targetId);
  let guard = 0;
  while (cur && cur.id !== currentId && guard++ < 50) {
    path.unshift(cur);
    cur = cur.predecessor_id ? byId.get(cur.predecessor_id) : undefined;
  }
  if (currentId && cur?.id !== currentId) return [];
  return path;
}

/** Alle Stufen, die von der aktuellen aus erreichbar sind (für die Zielauswahl). */
export function reachableLevels(levels: Level[], currentId: string | null): Level[] {
  return levels
    .filter((l) => l.is_active && l.id !== currentId && pathTo(levels, currentId, l.id).length > 0)
    .sort((a, b) => a.sort_order - b.sort_order);
}

export type Tree = Map<string | null, Profile[]>;

export function buildTree(profiles: Profile[]): Tree {
  const tree: Tree = new Map();
  for (const p of profiles) {
    const list = tree.get(p.manager_id) ?? [];
    list.push(p);
    tree.set(p.manager_id, list);
  }
  for (const list of tree.values()) list.sort((a, b) => a.full_name.localeCompare(b.full_name, "de"));
  return tree;
}

export function descendants(tree: Tree, id: string): Profile[] {
  const out: Profile[] = [];
  const stack = [...(tree.get(id) ?? [])];
  const seen = new Set<string>();
  while (stack.length) {
    const p = stack.pop()!;
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
    stack.push(...(tree.get(p.id) ?? []));
  }
  return out;
}

/** Beginn des Bewertungszeitraums (Monatsanfang) für eine Zielstufe. */
export function windowStart(target: Level, person: Profile, today: string): string | null {
  if (target.period === "none") return null;
  if (target.period === "since_start") return monthStart(person.start_date);
  const rolling = addMonths(today, -5);
  const since = monthStart(person.level_since);
  // Nach einer Höherstufung beginnt ein neuer Bewertungszeitraum.
  return since > rolling ? since : rolling;
}

function sumVolume(index: Map<string, MonthlyVolume[]>, userId: string, from: string | null, to: string): number {
  let total = 0;
  for (const row of index.get(userId) ?? []) {
    if ((from === null || row.month >= from) && row.month <= to) total += Number(row.volume);
  }
  return total;
}

export function indexVolumes(rows: MonthlyVolume[]): Map<string, MonthlyVolume[]> {
  const index = new Map<string, MonthlyVolume[]>();
  for (const r of rows) {
    const list = index.get(r.user_id) ?? [];
    list.push(r);
    index.set(r.user_id, list);
  }
  return index;
}

export type Area = {
  key: string;
  label: string;
  kind: "own" | "line";
  profi: boolean;
  volume: number;
  counted: number;
};

export type Evaluation = {
  target: Level;
  windowStart: string | null;
  ownVolume: number;
  teamVolumeRaw: number;
  teamVolumeCounted: number;
  reqOwn: number | null;
  reqTeam: number | null;
  ownPct: number | null;
  teamPct: number | null;
  /** Gesamtfortschritt = schwächstes der geforderten Kriterien */
  overallPct: number;
  areas: Area[];
  capped: boolean;
  special: boolean; // Sonderkriterien, nicht automatisch auswertbar
};

/**
 * Wertet aus, wie weit eine Person auf dem Weg zur Zielstufe ist.
 * - Eigenvolumen: abgerechnetes Netto-Volumen der Person im Bewertungszeitraum
 * - Teamvolumen: Eigenvolumen + Volumen aller direkt/indirekt zugeordneten Personen
 * - Bereichsregel (area_caps): die stärksten Bereiche zählen zusammen nur bis zu x % des Sollwerts;
 *   das Eigenvolumen gilt als eigener Bereich.
 */
export function evaluate(args: {
  person: Profile;
  target: Level;
  levels: Level[];
  tree: Tree;
  volumes: Map<string, MonthlyVolume[]>;
  today: string;
}): Evaluation {
  const { person, target, levels, tree, volumes, today } = args;
  const byId = levelMap(levels);
  const from = windowStart(target, person, today);
  const to = monthStart(today);
  const special = target.period === "none" && target.req_own_volume === null && target.req_team_volume === null;

  const ownVolume = sumVolume(volumes, person.id, from, to);
  const areas: Area[] = [
    { key: "own", label: "Eigenes Geschäft", kind: "own", profi: false, volume: ownVolume, counted: ownVolume },
  ];
  for (const direct of tree.get(person.id) ?? []) {
    let volume = sumVolume(volumes, direct.id, from, to);
    for (const d of descendants(tree, direct.id)) volume += sumVolume(volumes, d.id, from, to);
    const track = direct.career_level_id ? byId.get(direct.career_level_id)?.track : undefined;
    areas.push({ key: direct.id, label: direct.full_name, kind: "line", profi: track === "profi", volume, counted: volume });
  }

  const reqTeam = target.req_team_volume === null ? null : Number(target.req_team_volume);
  const reqOwn = target.req_own_volume === null ? null : Number(target.req_own_volume);
  const teamVolumeRaw = areas.reduce((s, a) => s + a.volume, 0);
  let capped = false;

  if (reqTeam) {
    // Profiberater-Linien zählen zusammen höchstens mit x % des Sollwerts
    if (target.profi_cap_pct) {
      const limit = (reqTeam * target.profi_cap_pct) / 100;
      const profiTotal = areas.filter((a) => a.profi).reduce((s, a) => s + a.counted, 0);
      if (profiTotal > limit) {
        const factor = limit / profiTotal;
        for (const a of areas) if (a.profi) a.counted *= factor;
        capped = true;
      }
    }
    // Bereichsregel: stärkster Bereich max. caps[0] %, die zwei stärksten zusammen max. caps[1] % …
    const caps = target.area_caps ?? [];
    if (caps.length) {
      const sorted = [...areas].sort((a, b) => b.counted - a.counted);
      let running = 0;
      sorted.forEach((area, i) => {
        if (i < caps.length) {
          const limit = (reqTeam * caps[i]!) / 100;
          const allowed = Math.max(0, limit - running);
          if (area.counted > allowed) {
            area.counted = allowed;
            capped = true;
          }
        }
        running += area.counted;
      });
    }
  }

  const teamVolumeCounted = areas.reduce((s, a) => s + a.counted, 0);
  const ownPct = reqOwn ? ownVolume / reqOwn : null;
  const teamPct = reqTeam ? teamVolumeCounted / reqTeam : null;
  const parts = [ownPct, teamPct].filter((p): p is number => p !== null);
  const overallPct = parts.length ? Math.min(...parts.map((p) => Math.min(1, p))) : 0;

  return {
    target,
    windowStart: from,
    ownVolume,
    teamVolumeRaw,
    teamVolumeCounted,
    reqOwn,
    reqTeam,
    ownPct,
    teamPct,
    overallPct,
    areas: areas.sort((a, b) => b.volume - a.volume),
    capped,
    special,
  };
}

/** Ziel für die Auswertung: nächste Stufe auf dem Weg zum persönlichen Karriereziel. */
export function nextStep(levels: Level[], person: Profile, targetLevelId: string | null | undefined): Level | null {
  const path = pathTo(levels, person.career_level_id, targetLevelId ?? null);
  if (path.length) return path[0]!;
  return nextLevels(levels, person.career_level_id)[0] ?? null;
}

/**
 * Unverbindliches Rechenbeispiel: Provision aus eigenem Volumen plus Differenzprovision
 * auf das Volumen direkter Linien. Keine Zusage – tatsächliche Vergütung laut Abrechnung.
 */
export function commissionExample(args: {
  rate: number;
  ownMonthlyVolume: number;
  lines?: { volume: number; rate: number }[];
}): { own: number; difference: number; total: number } {
  const own = (args.ownMonthlyVolume * args.rate) / 1000;
  const difference = (args.lines ?? []).reduce(
    (s, l) => s + (l.volume * Math.max(0, args.rate - l.rate)) / 1000,
    0,
  );
  return { own, difference, total: own + difference };
}
