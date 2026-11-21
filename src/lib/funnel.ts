// Rückwärtsrechnung: Aus einem Volumenziel werden über persönliche Quoten Aktivitätsziele.
// Die Schritte des Trichters stehen in activity_types.funnel_step, die Quoten im Profil
// (bzw. als Standard an der Organisation). Nichts davon ist im Code festgelegt.

import type { Tables } from "@/lib/supabase/database.types";

export type ActivityType = Tables<"activity_types">;
export type Funnel = { avg_volume: number; rates: Record<string, number> };

const FALLBACK: Funnel = { avg_volume: 25000, rates: {} };

export function resolveFunnel(orgDefault: unknown, personal: unknown): Funnel {
  const o = (orgDefault ?? {}) as Partial<Funnel>;
  const p = (personal ?? {}) as Partial<Funnel>;
  return {
    avg_volume: Number(p.avg_volume ?? o.avg_volume ?? FALLBACK.avg_volume) || FALLBACK.avg_volume,
    rates: { ...(o.rates ?? {}), ...(p.rates ?? {}) },
  };
}

export function funnelSteps(types: ActivityType[]): ActivityType[] {
  return types
    .filter((t) => t.is_active && t.funnel_step !== null)
    .sort((a, b) => (a.funnel_step ?? 0) - (b.funnel_step ?? 0));
}

export type FunnelPlan = {
  deals: number;
  steps: { key: string; name: string; count: number; rate: number }[];
};

/** Wie viele Abschlüsse und Gespräche braucht es für das Volumenziel? */
export function planBackward(targetVolume: number, funnel: Funnel, steps: ActivityType[]): FunnelPlan {
  const deals = targetVolume > 0 ? Math.ceil(targetVolume / funnel.avg_volume) : 0;
  let need = deals;
  const result: FunnelPlan["steps"] = [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i]!;
    const rate = Math.min(1, Math.max(0.05, Number(funnel.rates[step.key] ?? 0.5)));
    need = need / rate;
    result.unshift({ key: step.key, name: step.name, count: Math.ceil(need), rate });
  }
  return { deals, steps: result };
}

export function targetsFromPlan(plan: FunnelPlan): Record<string, number> {
  return Object.fromEntries(plan.steps.map((s) => [s.key, s.count]));
}

export function readTargets(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object") return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0) out[k] = n;
  }
  return out;
}
