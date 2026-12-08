"use client";

import { useId, useState, type ReactNode } from "react";
import { Badge, type Tone } from "@/components/ui";
import { STATUS_LABEL, compactINR, type GoalStatus } from "@/lib/baby";

/** Fixed series colours: one per goal family, never reassigned by rank. */
export const GOAL_COLORS = {
  education: "var(--goal-1)",
  marriage: "var(--goal-2)",
  other: "var(--goal-3)",
  retirement: "var(--goal-4)",
} as const;

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs text-ink-soft">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[11px] text-ink-soft">{hint}</span> : null}
    </label>
  );
}

/**
 * Number input that keeps what is typed ("10." or "") and reports a number.
 * Shows the amount in lakh / crore under the box when `money` is set.
 */
export function NumInput({
  value,
  onChange,
  money,
  suffix,
  min = 0,
  step = "any",
  ariaLabel,
  className = "",
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  money?: boolean;
  suffix?: string;
  min?: number;
  step?: string;
  ariaLabel?: string;
  className?: string;
}) {
  const [text, setText] = useState(value === null ? "" : String(value));
  const [seen, setSeen] = useState(value);

  // Resync only when the stored value changes from outside (reset, discard, switch child).
  if (seen !== value) {
    setSeen(value);
    const parsed = text.trim() === "" ? null : Number(text);
    if (parsed !== value) setText(value === null ? "" : String(value));
  }

  return (
    <span className="block">
      <span className="relative block">
        <input
          className={`field tabular-nums ${suffix ? "pr-10" : ""} ${className}`}
          type="number"
          inputMode="decimal"
          min={min}
          step={step}
          aria-label={ariaLabel}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const raw = e.target.value.trim();
            if (raw === "") onChange(null);
            else if (Number.isFinite(Number(raw))) onChange(Number(raw));
          }}
        />
        {suffix ? (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-ink-soft">
            {suffix}
          </span>
        ) : null}
      </span>
      {money && value ? <span className="mt-1 block text-[11px] text-ink-soft">{compactINR(value)}</span> : null}
    </span>
  );
}

const STATUS_TONE: Record<GoalStatus, Tone> = {
  free: "safe",
  "on-track": "neutral",
  building: "neutral",
  running: "tight",
  done: "neutral",
};

export function StatusBadge({ status }: { status: GoalStatus }) {
  return (
    <Badge tone={STATUS_TONE[status]}>
      {status === "free" ? "✓ " : ""}
      {STATUS_LABEL[status]}
    </Badge>
  );
}

/** Single-value ring for a headline percentage. */
export function Ring({ pct, size = 112, label }: { pct: number; size?: number; label: string }) {
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${clamped.toFixed(0)}%`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--paper-deep)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--mint-bright)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(clamped / 100) * c} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-2xl font-semibold text-ink">{clamped.toFixed(0)}%</span>
        <span className="text-[11px] text-ink-soft">funded</span>
      </div>
    </div>
  );
}

/** Track + fill bar for "saved of required"; colour marks which goal it is. */
export function GoalBar({
  label,
  saved,
  required,
  color,
  note,
}: {
  label: string;
  saved: number;
  required: number;
  color: string;
  note?: ReactNode;
}) {
  const pct = required > 0 ? Math.min(100, (saved / required) * 100) : 100;
  const [hover, setHover] = useState(false);
  const id = useId();
  return (
    <div
      className="relative"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      tabIndex={0}
      aria-describedby={id}
    >
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="flex min-w-0 items-center gap-2 text-ink">
          <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color }} />
          <span className="truncate font-medium">{label}</span>
        </span>
        <span className="shrink-0 font-mono text-xs text-ink-soft">
          {pct.toFixed(0)}% · {compactINR(saved)} of {compactINR(required)}
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-paper-deep">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
      {note ? <p className="mt-1 text-xs text-ink-soft">{note}</p> : null}
      <div
        id={id}
        role="tooltip"
        className={`pointer-events-none absolute right-0 top-full z-10 mt-1 rounded-lg bg-ink px-3 py-2 text-xs text-on-ink shadow-[var(--shadow-soft)] transition-opacity ${
          hover ? "opacity-100" : "opacity-0"
        }`}
      >
        {label}: saved {compactINR(saved)}, needs {compactINR(required)}, left {compactINR(Math.max(0, required - saved))}
      </div>
    </div>
  );
}

export function Section({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 rounded-2xl border border-line bg-white/70 p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-ink">{title}</h2>
          {description ? <p className="mt-1 text-sm text-ink-soft">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Stat({ label, value, note, tone }: { label: string; value: ReactNode; note?: ReactNode; tone?: "good" | "warn" }) {
  return (
    <div className="min-w-0 rounded-xl bg-paper-deep/60 px-4 py-3">
      <p className="text-xs text-ink-soft">{label}</p>
      <p
        className={`mt-0.5 truncate font-mono text-xl font-semibold ${
          tone === "good" ? "text-safe" : tone === "warn" ? "text-warn" : "text-ink"
        }`}
      >
        {value}
      </p>
      {note ? <p className="mt-0.5 text-xs text-ink-soft">{note}</p> : null}
    </div>
  );
}
