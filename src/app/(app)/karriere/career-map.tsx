import type { Level } from "@/lib/career";
import { promille } from "@/lib/format";

type NodeState = "done" | "current" | "path" | "target" | "idle";

/**
 * Das Karrieremodell als "V": ein gemeinsamer Stamm, danach zwei Wege.
 * Die Stufen kommen aus der Datenbank; gezeichnet wird, was dort hinterlegt ist.
 */
export function CareerMap({
  levels,
  currentId,
  doneIds,
  pathIds,
  targetId,
}: {
  levels: Level[];
  currentId: string | null;
  doneIds: Set<string>;
  pathIds: Set<string>;
  targetId: string | null;
}) {
  const active = levels.filter((l) => l.is_active).sort((a, b) => a.sort_order - b.sort_order);
  const stem = active.filter((l) => l.track === "qualifikation" || l.track === "berater");
  const lead = active.filter((l) => l.track === "fuehrung");
  const profi = active.filter((l) => l.track === "profi");

  const W = 1080;
  const stepY = 46;
  const rows = stem.length + Math.max(lead.length, profi.length);
  const H = rows * stepY + 70;
  const cx = 510;
  const forkY = H - 40 - (stem.length - 1) * stepY;

  const stemPts = stem.map((l, i) => ({ l, x: cx, y: H - 40 - i * stepY }));
  const leadPts = lead.map((l, i) => ({ l, x: cx - (i + 1) * 54, y: forkY - (i + 1) * stepY }));
  const profiPts = profi.map((l, i) => ({ l, x: cx + (i + 1) * 54, y: forkY - (i + 1) * stepY }));

  const state = (id: string): NodeState =>
    id === currentId ? "current" : id === targetId ? "target" : doneIds.has(id) ? "done" : pathIds.has(id) ? "path" : "idle";

  const line = (pts: { x: number; y: number }[]) => pts.map((p) => `${p.x} ${p.y}`).join(" L");
  const fork = { x: cx, y: forkY };

  const node = (p: { l: Level; x: number; y: number }, side: "left" | "right" | "stem", i: number) => {
    const s = state(p.l.id);
    const labelX = side === "left" ? p.x - 18 : p.x + 18;
    const anchor = side === "left" ? "end" : "start";
    const strong = s === "current" || s === "target";
    return (
      <g key={p.l.id} className="animate-fade" style={{ animationDelay: `${300 + i * 70}ms` }}>
        {s === "current" && (
          <circle cx={p.x} cy={p.y} r="16" fill="#d3d800" opacity="0.35">
            <animate attributeName="r" values="12;20;12" dur="2.6s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.45;0.1;0.45" dur="2.6s" repeatCount="indefinite" />
          </circle>
        )}
        {s === "target" ? (
          <path
            d={`M${p.x} ${p.y - 14}l4 10 10 4-10 4-4 10-4-10-10-4 10-4z`}
            fill="#d3d800"
            stroke="#00325b"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        ) : (
          <circle
            cx={p.x}
            cy={p.y}
            r={s === "current" ? 9 : 7}
            fill={s === "done" ? "#00325b" : s === "current" ? "#d3d800" : "#ffffff"}
            stroke={s === "idle" ? "#d2d2d7" : s === "path" ? "#009ee3" : "#00325b"}
            strokeWidth={s === "idle" ? 2 : 2.5}
          />
        )}
        <text x={labelX} y={p.y - 1} textAnchor={anchor} fontSize="15" fontWeight={strong ? 700 : 500} fill={s === "idle" ? "#86868b" : "#00325b"}>
          {p.l.name}
        </text>
        <text x={labelX} y={p.y + 15} textAnchor={anchor} fontSize="12" fill="#86868b">
          {promille(p.l.provision_rate)}
          {s === "current" ? " · hier stehst du" : s === "target" ? " · dein Ziel" : ""}
        </text>
      </g>
    );
  };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Karrieremodell mit deiner Position und deinem Ziel">
      <text x={cx - 54 - 18} y={22} textAnchor="end" fontSize="13" fontWeight="600" fill="#009ee3">
        Führungskarriere
      </text>
      <text x={cx + 54 + 18} y={22} textAnchor="start" fontSize="13" fontWeight="600" fill="#009ee3">
        Profiberaterkarriere
      </text>
      <path d={`M${line(stemPts)}`} stroke="#d2d2d7" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d={`M${line([fork, ...leadPts])}`} stroke="#d2d2d7" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d={`M${line([fork, ...profiPts])}`} stroke="#d2d2d7" strokeWidth="3" fill="none" strokeLinecap="round" />
      {stemPts.map((p, i) => node(p, "stem", i))}
      {leadPts.map((p, i) => node(p, "left", stem.length + i))}
      {profiPts.map((p, i) => node(p, "right", stem.length + i))}
    </svg>
  );
}
