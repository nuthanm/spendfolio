"use client";

import { useState } from "react";
import { compactINR } from "@/lib/baby";
import { formatINR } from "@/lib/finance";

export type DonutSlice = { key: string; label: string; amount: number; color: string };

function arcPath(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const p = (r: number, a: number) => `${(cx + r * Math.sin(a)).toFixed(2)},${(cy - r * Math.cos(a)).toFixed(2)}`;
  return `M${p(r1, a0)} A${r1},${r1} 0 ${large} 1 ${p(r1, a1)} L${p(r0, a1)} A${r0},${r0} 0 ${large} 0 ${p(r0, a0)} Z`;
}

/** Part-to-whole ring with a legend that carries every value. */
export function DonutChart({ slices, centerLabel }: { slices: DonutSlice[]; centerLabel: string }) {
  const [active, setActive] = useState<string | null>(null);
  const visible = slices.filter((s) => s.amount > 0);
  const total = visible.reduce((t, s) => t + s.amount, 0);
  if (total <= 0) return <p className="text-sm text-ink-soft">No spending recorded for this period.</p>;
  const size = 200;
  const c = size / 2;
  const arcs = visible.map((s, i) => {
    const before = visible.slice(0, i).reduce((t, x) => t + x.amount, 0);
    const a0 = (before / total) * Math.PI * 2;
    const sweep = (s.amount / total) * Math.PI * 2;
    // A single full slice cannot be drawn as one arc; stop just short of a full turn.
    return { ...s, a0, a1: a0 + Math.min(sweep, Math.PI * 2 - 0.0001) };
  });
  const sel = arcs.find((a) => a.key === active);

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={`Spending split, total ${formatINR(total)}`}>
          {arcs.length === 1 ? (
            <circle cx={c} cy={c} r={75} fill="none" stroke={arcs[0].color} strokeWidth={active ? 38 : 34} onMouseEnter={() => setActive(arcs[0].key)} onMouseLeave={() => setActive(null)} />
          ) : arcs.map((a) => (
            <path
              key={a.key}
              d={arcPath(c, c, 58, active === a.key ? 96 : 92, a.a0, a.a1)}
              fill={a.color}
              stroke="var(--card)"
              strokeWidth={2}
              opacity={active && active !== a.key ? 0.45 : 1}
              onMouseEnter={() => setActive(a.key)}
              onMouseLeave={() => setActive(null)}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="max-w-24 truncate text-[11px] text-ink-soft">{sel ? sel.label : centerLabel}</span>
          <span className="font-mono text-lg font-semibold text-ink">{compactINR(sel ? sel.amount : total)}</span>
          {sel ? <span className="text-[11px] text-ink-soft">{((sel.amount / total) * 100).toFixed(1)}%</span> : null}
        </div>
      </div>
      <ul className="min-w-56 flex-1 space-y-1">
        {arcs.map((a) => (
          <li
            key={a.key}
            className={`flex items-center justify-between gap-3 rounded-md px-1.5 py-1 text-sm ${active === a.key ? "bg-paper-deep/70" : ""}`}
            onMouseEnter={() => setActive(a.key)}
            onMouseLeave={() => setActive(null)}
          >
            <span className="flex min-w-0 items-center gap-2 text-ink">
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: a.color }} />
              <span className="truncate">{a.label}</span>
            </span>
            <span className="shrink-0 font-mono text-ink">
              {formatINR(a.amount)} <span className="text-xs text-ink-soft">{((a.amount / total) * 100).toFixed(0)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export type MonthBar = { key: string; label: string; amount: number };

/** Month-on-month totals; click a bar to open that month. */
export function MonthBars({
  months,
  selected,
  onSelect,
}: {
  months: MonthBar[];
  selected?: string;
  onSelect?: (key: string) => void;
}) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(1, ...months.map((m) => m.amount));
  const withData = months.filter((m) => m.amount > 0);
  const avg = withData.length ? withData.reduce((t, m) => t + m.amount, 0) / withData.length : 0;
  if (withData.length === 0) return <p className="text-sm text-ink-soft">No spending in these months yet.</p>;

  return (
    <div>
      <div className="relative h-44 border-b border-line">
        <div className="absolute inset-x-0 bottom-0 top-6 flex items-end gap-1.5 sm:gap-2">
          {months.map((m, i) => {
            const prev = months[i - 1];
            const change = prev && prev.amount > 0 ? ((m.amount - prev.amount) / prev.amount) * 100 : null;
            const isSel = selected === m.key;
            return (
              <button
                key={m.key}
                type="button"
                className="relative flex h-full flex-1 flex-col justify-end outline-none focus-visible:ring-2 focus-visible:ring-mint"
                aria-label={`${m.label}: ${formatINR(m.amount)}`}
                aria-pressed={isSel}
                onMouseEnter={() => setActive(m.key)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(m.key)}
                onBlur={() => setActive(null)}
                onClick={() => onSelect?.(m.key)}
              >
                <span
                  className="block w-full rounded-t-[4px]"
                  style={{
                    height: `${m.amount > 0 ? Math.max(2, (m.amount / max) * 100) : 0}%`,
                    background: "var(--goal-1)",
                    opacity: selected && !isSel ? 0.5 : 1,
                  }}
                />
                {active === m.key ? (
                  <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 w-max -translate-x-1/2 rounded-lg bg-ink px-3 py-2 text-left text-xs text-on-ink shadow-[var(--shadow-soft)]">
                    {m.label}: {formatINR(m.amount)}
                    {change !== null ? (
                      <>
                        <br />
                        {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(0)}% vs previous month
                      </>
                    ) : null}
                  </span>
                ) : null}
              </button>
            );
          })}
          {avg > 0 ? (
            <div
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-ink-soft/70"
              style={{ bottom: `${(avg / max) * 100}%` }}
            >
              <span className="absolute -top-4 right-0 rounded bg-surface px-1 text-[10px] text-ink-soft">avg {compactINR(avg)}</span>
            </div>
          ) : null}
        </div>
      </div>
      <div className="mt-1.5 flex gap-1.5 sm:gap-2">
        {months.map((m) => (
          <span
            key={m.key}
            className={`flex-1 truncate text-center text-[10px] ${selected === m.key ? "font-semibold text-ink" : "text-ink-soft"}`}
          >
            {m.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Ranked horizontal bars for the top categories. */
export function TopCategories({
  items,
  colors,
  total,
}: {
  items: { category: string; amount: number }[];
  colors: Map<string, string>;
  total: number;
}) {
  if (items.length === 0) return <p className="text-sm text-ink-soft">No spending recorded yet.</p>;
  const max = Math.max(1, ...items.map((i) => i.amount));
  return (
    <ol className="space-y-3">
      {items.map((it, idx) => {
        const color = colors.get(it.category) ?? "var(--chart-9)";
        return (
          <li key={it.category}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 text-ink">
                <span className="w-4 text-xs text-ink-soft">{idx + 1}</span>
                <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color }} />
                <span className="truncate">{it.category}</span>
              </span>
              <span className="shrink-0 font-mono text-ink">
                {formatINR(it.amount)}{" "}
                <span className="text-xs text-ink-soft">{total > 0 ? ((it.amount / total) * 100).toFixed(0) : 0}%</span>
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-paper-deep">
              <div className="h-full rounded-full" style={{ width: `${(it.amount / max) * 100}%`, background: color }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
