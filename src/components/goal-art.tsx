import {
  Car,
  GraduationCap,
  HeartHandshake,
  Home,
  Landmark,
  Mountain,
  Plane,
  Rocket,
  Star,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import clsx from "clsx";

export const GOAL_CATEGORIES: { key: string; label: string; icon: LucideIcon }[] = [
  { key: "freiheit", label: "Finanzielle Freiheit", icon: Landmark },
  { key: "eigenheim", label: "Eigenheim", icon: Home },
  { key: "familie", label: "Familie", icon: HeartHandshake },
  { key: "auto", label: "Traumauto", icon: Car },
  { key: "reisen", label: "Besondere Reisen", icon: Plane },
  { key: "unabhaengigkeit", label: "Persönliche Unabhängigkeit", icon: Mountain },
  { key: "unternehmen", label: "Unternehmerischer Erfolg", icon: Rocket },
  { key: "team", label: "Eigenes Team", icon: UsersRound },
  { key: "entwicklung", label: "Persönliche Entwicklung", icon: GraduationCap },
  { key: "sonstiges", label: "Etwas ganz Eigenes", icon: Star },
];

export const goalCategory = (key: string) => GOAL_CATEGORIES.find((c) => c.key === key) ?? GOAL_CATEGORIES.at(-1)!;

const PALETTES = [
  ["#009ee3", "#d3d800", "#ffffff", "#cbcdb9", "#66c5ee"],
  ["#d3d800", "#009ee3", "#cbcdb9", "#ffffff", "#e5e866"],
  ["#cbcdb9", "#009ee3", "#ffffff", "#d3d800", "#66c5ee"],
  ["#ffffff", "#d3d800", "#009ee3", "#cbcdb9", "#e0e1d5"],
];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Abstraktes Motiv je Ziel: aufstrebende, kantige Flächen in den Markenfarben.
 * Ersetzt ein Foto, solange keines hinterlegt ist – und bleibt für jedes Ziel gleich.
 */
export function GoalArt({ seed, className }: { seed: string; className?: string }) {
  const h = hash(seed);
  const palette = PALETTES[h % PALETTES.length]!;
  const count = 5;
  const width = 400 / count;
  const columns = Array.from({ length: count }, (_, i) => {
    const r = ((h >> (i * 5)) & 31) / 31;
    const height = 70 + r * 130;
    return { x: i * width, height, color: palette[i % palette.length]!, lean: 18 + ((h >> (i * 3)) & 15) };
  });
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice" className={clsx("block", className)} aria-hidden>
      <rect width="400" height="240" fill="#00325b" />
      {columns.map((c, i) => (
        <g key={i}>
          <polygon
            points={`${c.x},240 ${c.x},${240 - c.height + c.lean} ${c.x + width * 0.45},${240 - c.height} ${c.x + width * 0.45},240`}
            fill="#ffffff"
            opacity="0.92"
          />
          <polygon
            points={`${c.x + width * 0.45},240 ${c.x + width * 0.45},${240 - c.height} ${c.x + width},${240 - c.height + c.lean * 0.5} ${c.x + width},240`}
            fill={c.color}
          />
        </g>
      ))}
    </svg>
  );
}

export function GoalIcon({ category, className }: { category: string; className?: string }) {
  const Icon = goalCategory(category).icon;
  return <Icon className={className} aria-hidden />;
}
