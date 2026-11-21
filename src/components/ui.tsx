import Link from "next/link";
import clsx from "clsx";
import { initials } from "@/lib/format";

/* ----------------------------------------------------------------------------
 * Bausteine der Oberfläche. Bewusst wenige, ruhige Elemente:
 * Karten auf Sand, tecis Blau als Fläche, Limette als Akzent, Tinos für Headlines.
 * -------------------------------------------------------------------------- */

export function Card({
  children,
  className,
  tone = "surface",
  hover = false,
}: {
  children: React.ReactNode;
  className?: string;
  tone?: "surface" | "navy" | "sand" | "lime";
  hover?: boolean;
}) {
  return (
    <div
      className={clsx(
        "rounded-(--radius-card) p-6 sm:p-8",
        tone === "surface" && "bg-surface",
        tone === "navy" && "bg-navy-800 text-white",
        tone === "sand" && "bg-sand-200 text-navy-800",
        tone === "lime" && "bg-lime-500 text-navy-800",
        hover && "card-hover",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  lead,
  actions,
}: {
  eyebrow?: string;
  title: string;
  lead?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-10 flex animate-rise flex-col gap-5 sm:mb-14 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <p className="mb-3 text-base font-semibold text-sky-500">{eyebrow}</p>}
        <h1 className="font-display text-5xl leading-[1.04] text-navy-800 sm:text-6xl lg:text-7xl">{title}</h1>
        {lead && <p className="mt-4 text-lg leading-snug font-medium text-muted sm:text-xl">{lead}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function SectionTitle({
  children,
  hint,
  action,
}: {
  children: React.ReactNode;
  hint?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h2 className="font-display text-2xl text-navy-800 sm:text-3xl">{children}</h2>
        {hint && <p className="mt-1.5 text-[15px] text-muted">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-300 ease-(--ease-out-expo) active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap";

const buttonVariants = {
  primary: "bg-sky-500 text-white hover:bg-[#0aaaf0]",
  navy: "bg-navy-800 text-white hover:bg-navy-700",
  accent: "bg-lime-500 text-navy-800 hover:bg-lime-300",
  secondary: "bg-sand-200 text-navy-800 hover:bg-sand-300",
  ghost: "text-sky-500 hover:bg-sky-500/8",
  onNavy: "bg-white/10 text-white hover:bg-white/20 ring-1 ring-white/15",
  danger: "bg-bad-soft text-bad hover:bg-bad hover:text-white",
} as const;

const buttonSizes = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-13 px-7 text-base",
} as const;

export type ButtonVariant = keyof typeof buttonVariants;
export type ButtonSize = keyof typeof buttonSizes;

export const buttonClass = (variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) =>
  clsx(buttonBase, buttonVariants[variant], buttonSizes[size], className);

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}

const badgeTones = {
  neutral: "bg-sand-200 text-ink",
  navy: "bg-navy-800 text-white",
  sky: "bg-sky-100 text-navy-800",
  lime: "bg-lime-500 text-navy-800",
  good: "bg-good-soft text-good",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  onNavy: "bg-white/12 text-white",
} as const;

export type BadgeTone = keyof typeof badgeTones;

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap",
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Ampel für "Bin ich auf Kurs?" – immer mit Text, nie nur Farbe. */
export function courseStatus(actualRatio: number, expectedRatio: number): { tone: BadgeTone; label: string } {
  if (actualRatio >= 1) return { tone: "good", label: "Ziel erreicht" };
  if (expectedRatio <= 0.02) return { tone: "sky", label: "Gerade gestartet" };
  const ratio = actualRatio / expectedRatio;
  if (ratio >= 0.9) return { tone: "good", label: "Auf Kurs" };
  if (ratio >= 0.65) return { tone: "warn", label: "Leicht hinter Plan" };
  return { tone: "bad", label: "Hinter Plan" };
}

export function Progress({
  value,
  marker,
  tone = "navy",
  size = "md",
  onNavy = false,
  delay = 150,
  label,
}: {
  value: number; // 0–1 (darüber wird gekappt)
  marker?: number; // Soll-Stand 0–1
  tone?: "navy" | "sky" | "lime" | "good" | "warn" | "bad";
  size?: "sm" | "md" | "lg";
  onNavy?: boolean;
  delay?: number;
  label?: string;
}) {
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const fill = {
    navy: "bg-navy-800",
    sky: "bg-sky-500",
    lime: "bg-lime-500",
    good: "bg-good",
    warn: "bg-warn",
    bad: "bg-bad",
  }[tone];
  return (
    <div
      className={clsx(
        "relative w-full rounded-full",
        onNavy ? "bg-white/15" : "bg-sand-200",
        size === "sm" && "h-1.5",
        size === "md" && "h-2.5",
        size === "lg" && "h-3.5",
      )}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      aria-label={label}
    >
      <div className="absolute inset-0 overflow-hidden rounded-full">
        <div
          className={clsx("grow-x h-full rounded-full", fill)}
          style={{ width: `${v * 100}%`, "--grow-delay": `${delay}ms` } as React.CSSProperties}
        />
      </div>
      {marker !== undefined && marker > 0 && marker < 1 && (
        <div
          className={clsx(
            "absolute -top-1 -bottom-1 w-0.5 rounded-full",
            onNavy ? "bg-white" : "bg-navy-800/70",
          )}
          style={{ left: `${marker * 100}%` }}
          title="Soll-Stand heute"
        />
      )}
    </div>
  );
}

export function Ring({
  value,
  size = 132,
  stroke = 10,
  onNavy = false,
  tone = "lime",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  onNavy?: boolean;
  tone?: "lime" | "sky" | "navy" | "good";
  children?: React.ReactNode;
}) {
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const color = { lime: "#d3d800", sky: "#009ee3", navy: "#00325b", good: "#1f8a5f" }[tone];
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          stroke={onNavy ? "rgb(255 255 255 / 0.14)" : "#eaebe3"}
        />
        <circle
          className="ring-draw"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke={color}
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - v)}
          style={{ "--ring-circ": circ } as React.CSSProperties}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function Stat({
  label,
  value,
  sub,
  onNavy = false,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  onNavy?: boolean;
}) {
  return (
    <div>
      <p className={clsx("text-sm", onNavy ? "text-white/70" : "text-muted")}>{label}</p>
      <p
        className={clsx(
          "tabular mt-1 text-3xl font-medium tracking-tight",
          onNavy ? "text-white" : "text-navy-800",
        )}
      >
        {value}
      </p>
      {sub && <p className={clsx("mt-1 text-sm", onNavy ? "text-white/70" : "text-muted")}>{sub}</p>}
    </div>
  );
}

export function Avatar({ name, size = "md", tone = "navy" }: { name: string; size?: "sm" | "md" | "lg"; tone?: "navy" | "sand" | "lime" }) {
  return (
    <span
      aria-hidden
      className={clsx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-medium",
        size === "sm" && "size-8 text-xs",
        size === "md" && "size-10 text-sm",
        size === "lg" && "size-14 text-lg",
        tone === "navy" && "bg-navy-800 text-white",
        tone === "sand" && "bg-sand-300 text-navy-800",
        tone === "lime" && "bg-lime-500 text-navy-800",
      )}
    >
      {initials(name)}
    </span>
  );
}

export function EmptyState({
  title,
  text,
  action,
  icon,
}: {
  title: string;
  text?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-(--radius-card) bg-surface px-6 py-16 text-center">
      {icon && <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-sand-200 text-navy-800">{icon}</div>}
      <p className="font-display text-2xl text-navy-800">{title}</p>
      {text && <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ------------------------------- Formulare -------------------------------- */

export const inputClass =
  "w-full rounded-xl border border-sand-300 bg-surface px-4 py-3 text-[17px] text-ink placeholder:text-faint transition-shadow duration-200 focus:border-sky-500 focus:outline-none focus:ring-4 focus:ring-sky-500/20";

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={clsx("block", className)}>
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs leading-relaxed text-muted">{hint}</span>}
    </label>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={clsx(inputClass, props.className)} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={clsx(inputClass, "resize-y leading-relaxed", props.className)} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={clsx(
        inputClass,
        "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2300325b%22 stroke-width=%222%22 stroke-linecap=%22round%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-size-[16px] bg-position-[right_1rem_center] bg-no-repeat pr-10",
        props.className,
      )}
    />
  );
}

/** Kleine Tabs als Links (serverseitig, über Suchparameter). */
export function Tabs({
  items,
  active,
}: {
  items: { key: string; label: string; href: string; count?: number }[];
  active: string;
}) {
  return (
    <nav className="mb-8 inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-sand-200 p-1 text-sm [scrollbar-width:none]" aria-label="Ansicht">
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          scroll={false}
          aria-current={item.key === active ? "page" : undefined}
          className={clsx(
            "flex items-center gap-2 rounded-full px-4 py-2 font-medium whitespace-nowrap transition-all duration-300 ease-(--ease-out-expo)",
            item.key === active ? "bg-navy-800 text-white" : "text-muted hover:text-navy-800",
          )}
        >
          {item.label}
          {item.count !== undefined && (
            <span className={clsx("tabular rounded-full px-1.5 text-xs", item.key === active ? "bg-white/20 text-white" : "bg-sand-300")}>
              {item.count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
