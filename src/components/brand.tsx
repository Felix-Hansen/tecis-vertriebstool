import clsx from "clsx";

/** Bildzeichen: ein Stern als Zielpunkt über einem aufsteigenden Weg. */
export function Mark({ className, onNavy = false }: { className?: string; onNavy?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={clsx("size-7", className)} aria-hidden>
      <rect width="32" height="32" rx="10" fill={onNavy ? "#d3d800" : "#00325b"} />
      <path
        d="M16 6.5l1.9 5.6 5.6 1.9-5.6 1.9L16 21.5l-1.9-5.6-5.6-1.9 5.6-1.9z"
        fill={onNavy ? "#00325b" : "#d3d800"}
      />
      <path d="M9 25.5h14" stroke={onNavy ? "#00325b" : "#ffffff"} strokeWidth="2" strokeLinecap="round" opacity=".9" />
    </svg>
  );
}

/** tecis-Wortmarke (mit ®) plus Produktname. Blau auf Weiß, Weiß auf tecis Blau – wie im Manual vorgesehen. */
export function Wordmark({ onNavy = false, className }: { onNavy?: boolean; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-3", onNavy ? "text-white" : "text-navy-800", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={onNavy ? "/brand/tecis-weiss.png" : "/brand/tecis-blau.png"} alt="tecis" width={720} height={256} className="h-[22px] w-auto" />
      <span aria-hidden className="h-5 w-px bg-current opacity-25" />
      <span className="text-[17px] leading-none font-semibold tracking-tight">Kompass</span>
    </span>
  );
}

/**
 * Das "V" des Karrieremodells als ruhige, gezeichnete Linie:
 * ein gemeinsamer Start, zwei Wege nach oben, darüber der persönliche Stern.
 */
export function PathArt({ className }: { className?: string }) {
  const left = [
    [300, 520],
    [258, 440],
    [216, 360],
    [174, 280],
    [132, 200],
  ] as const;
  const right = [
    [300, 520],
    [342, 440],
    [384, 360],
    [426, 280],
    [468, 200],
  ] as const;
  return (
    <svg viewBox="0 0 600 600" className={className} fill="none" aria-hidden>
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#d3d800" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#d3d800" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="300" cy="96" r="150" fill="url(#glow)" className="animate-twinkle origin-[300px_96px]" />
      {[left, right].map((pts, side) => (
        <g key={side}>
          <path
            d={`M${pts.map((p) => p.join(" ")).join(" L")}`}
            stroke={side === 0 ? "#ffffff" : "#009ee3"}
            strokeOpacity={side === 0 ? 0.85 : 1}
            strokeWidth="3"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1}
          >
            <animate attributeName="stroke-dashoffset" from="1" to="0" dur="1.8s" begin={`${0.3 + side * 0.25}s`} fill="freeze" calcMode="spline" keySplines="0.16 1 0.3 1" keyTimes="0;1" />
          </path>
          {pts.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i === 0 ? 9 : 6} fill={i === 0 ? "#ffffff" : side === 0 ? "#ffffff" : "#009ee3"} opacity="0">
              <animate attributeName="opacity" from="0" to="1" dur="0.5s" begin={`${0.5 + side * 0.25 + i * 0.28}s`} fill="freeze" />
            </circle>
          ))}
        </g>
      ))}
      <g opacity="0">
        <animate attributeName="opacity" from="0" to="1" dur="0.9s" begin="1.9s" fill="freeze" />
        <path d="M300 52l11 33 33 11-33 11-11 33-11-33-33-11 33-11z" fill="#d3d800" />
      </g>
    </svg>
  );
}
