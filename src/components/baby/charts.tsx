"use client";

import { useState } from "react";
import { compactINR, yearAtAge, type GrowthEntry, type StageResult } from "@/lib/baby";
import { formatINR } from "@/lib/finance";
import { GOAL_COLORS } from "@/components/baby/ui";

function Tooltip({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute left-1/2 top-full z-20 mt-1 w-max max-w-72 -translate-x-1/2 rounded-lg bg-ink px-3 py-2 text-xs leading-relaxed text-on-ink shadow-[var(--shadow-soft)]"
    >
      {children}
    </div>
  );
}

/**
 * Horizontal bars, one per class: length is the future cost, the solid part is
 * what is saved, the tint is what is still needed.
 */
export function EducationTimeline({ results, age, dob }: { results: StageResult[]; age: number; dob: string }) {
  const [active, setActive] = useState<string | null>(null);
  const rows = results.filter((r) => r.status !== "done");
  const max = Math.max(1, ...rows.map((r) => r.required));
  if (rows.length === 0) return <p className="text-sm text-ink-soft">No classes ahead. Add one in the plan below.</p>;

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-ink-soft" aria-hidden>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: GOAL_COLORS.education }} /> Saved
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm opacity-30" style={{ background: GOAL_COLORS.education }} /> Still needed
        </span>
        <span>✓ = freedom (money ready)</span>
      </div>
      <ul className="space-y-1.5" aria-label="Future cost by class">
        {rows.map((r) => {
          const width = (r.required / max) * 100;
          const savedShare = r.required > 0 ? Math.min(1, r.saved / r.required) : 0;
          const year = yearAtAge(dob, r.stage.startAge);
          const isActive = active === r.stage.id;
          return (
            <li
              key={r.stage.id}
              className="relative grid grid-cols-[7.5rem_1fr_4.5rem] items-center gap-3 rounded-md py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-mint sm:grid-cols-[10rem_1fr_5rem]"
              tabIndex={0}
              onMouseEnter={() => setActive(r.stage.id)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(r.stage.id)}
              onBlur={() => setActive(null)}
            >
              <span className="truncate text-xs text-ink">
                {r.status === "free" ? "✓ " : ""}
                {r.stage.label}
                <span className="block text-[10px] text-ink-soft">
                  age {r.stage.startAge}
                  {year ? ` · ${year}` : ""}
                </span>
              </span>
              <span className="flex h-4 items-stretch" style={{ width: `${Math.max(width, 1.5)}%` }}>
                {savedShare > 0 ? (
                  <span
                    className="h-full rounded-l-[4px]"
                    style={{
                      width: `${savedShare * 100}%`,
                      background: GOAL_COLORS.education,
                      borderTopRightRadius: savedShare >= 1 ? 4 : 0,
                      borderBottomRightRadius: savedShare >= 1 ? 4 : 0,
                    }}
                  />
                ) : null}
                {savedShare < 1 ? (
                  <span
                    className="h-full rounded-r-[4px]"
                    style={{
                      width: `${(1 - savedShare) * 100}%`,
                      background: GOAL_COLORS.education,
                      opacity: 0.3,
                      marginLeft: savedShare > 0 ? 2 : 0,
                      borderTopLeftRadius: savedShare > 0 ? 0 : 4,
                      borderBottomLeftRadius: savedShare > 0 ? 0 : 4,
                    }}
                  />
                ) : null}
              </span>
              <span className="text-right font-mono text-xs text-ink">{compactINR(r.required)}</span>
              {isActive ? (
                <Tooltip>
                  <strong>{r.stage.label}</strong> · starts in {Math.max(0, r.stage.startAge - age).toFixed(1)} yrs
                  {year ? ` (${year})` : ""}
                  <br />
                  Future cost {formatINR(r.required)} (range {compactINR(r.requiredMin)} – {compactINR(r.requiredMax)})
                  <br />
                  Saved {formatINR(r.saved)} · {r.pct.toFixed(0)}%
                  <br />
                  {r.status === "free" ? "Freedom — nothing more to save" : `Save ${formatINR(r.monthly)} a month`}
                </Tooltip>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export type PlanSlice = { key: string; label: string; amount: number; color: string };

/** One stacked bar splitting this month's investment across goals. */
export function MonthlyPlanBar({ slices }: { slices: PlanSlice[] }) {
  const [active, setActive] = useState<string | null>(null);
  const visible = slices.filter((s) => s.amount > 0);
  const total = visible.reduce((t, s) => t + s.amount, 0);
  if (total <= 0) {
    return <p className="text-sm text-ink-soft">Every goal is funded — nothing more to invest each month.</p>;
  }
  return (
    <div>
      <div className="flex h-5 w-full gap-[2px]" aria-hidden>
        {visible.map((s, i) => (
          <span
            key={s.key}
            className="relative h-full"
            style={{
              width: `${(s.amount / total) * 100}%`,
              minWidth: 4,
              background: s.color,
              borderTopLeftRadius: i === 0 ? 4 : 0,
              borderBottomLeftRadius: i === 0 ? 4 : 0,
              borderTopRightRadius: i === visible.length - 1 ? 4 : 0,
              borderBottomRightRadius: i === visible.length - 1 ? 4 : 0,
              opacity: active && active !== s.key ? 0.45 : 1,
            }}
            onMouseEnter={() => setActive(s.key)}
            onMouseLeave={() => setActive(null)}
          >
            {active === s.key ? (
              <Tooltip>
                {s.label}: {formatINR(s.amount)} a month ({((s.amount / total) * 100).toFixed(0)}%)
              </Tooltip>
            ) : null}
          </span>
        ))}
      </div>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {visible.map((s) => (
          <li
            key={s.key}
            className="flex items-center justify-between gap-3 text-sm"
            onMouseEnter={() => setActive(s.key)}
            onMouseLeave={() => setActive(null)}
          >
            <span className="flex min-w-0 items-center gap-2 text-ink">
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: s.color }} />
              <span className="truncate">{s.label}</span>
            </span>
            <span className="font-mono text-ink">
              {formatINR(s.amount)} <span className="text-xs text-ink-soft">({((s.amount / total) * 100).toFixed(0)}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Weight over time, one line, with a hover read-out. */
export function GrowthChart({ entries }: { entries: GrowthEntry[] }) {
  const [active, setActive] = useState<number | null>(null);
  const points = entries.filter((e) => e.weightKg !== null);
  if (points.length < 2) {
    return <p className="text-sm text-ink-soft">Add at least two weight measurements to see the growth line.</p>;
  }
  const W = 640;
  const H = 200;
  const pad = { l: 40, r: 16, t: 12, b: 28 };
  const times = points.map((p) => new Date(`${p.date}T00:00:00`).getTime());
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const wMax = Math.max(...points.map((p) => p.weightKg as number));
  const yMax = Math.ceil(wMax * 1.15);
  const x = (t: number) => pad.l + ((t - t0) / Math.max(1, t1 - t0)) * (W - pad.l - pad.r);
  const y = (w: number) => pad.t + (1 - w / yMax) * (H - pad.t - pad.b);
  const ticks = [0, yMax / 2, yMax];
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(times[i]).toFixed(1)},${y(p.weightKg as number).toFixed(1)}`).join(" ");
  const sel = active !== null ? points[active] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Weight from ${points[0].weightKg} kg to ${points[points.length - 1].weightKg} kg`}
        onMouseLeave={() => setActive(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - rect.left) / rect.width) * W;
          let best = 0;
          times.forEach((t, i) => {
            if (Math.abs(x(t) - px) < Math.abs(x(times[best]) - px)) best = i;
          });
          setActive(best);
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} strokeDasharray={t ? "3 4" : undefined} />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--ink-soft)">
              {t.toFixed(0)}
            </text>
          </g>
        ))}
        <text x={pad.l} y={H - 8} fontSize="11" fill="var(--ink-soft)">
          {points[0].date}
        </text>
        <text x={W - pad.r} y={H - 8} textAnchor="end" fontSize="11" fill="var(--ink-soft)">
          {points[points.length - 1].date}
        </text>
        <path d={d} fill="none" stroke="var(--goal-1)" strokeWidth={2} strokeLinejoin="round" />
        {sel ? <line x1={x(times[active!])} x2={x(times[active!])} y1={pad.t} y2={H - pad.b} stroke="var(--ink-soft)" strokeWidth={1} /> : null}
        {points.map((p, i) => (
          <circle
            key={p.id}
            cx={x(times[i])}
            cy={y(p.weightKg as number)}
            r={active === i ? 5 : 4}
            fill="var(--goal-1)"
            stroke="var(--card)"
            strokeWidth={2}
          />
        ))}
      </svg>
      <p className="mt-1 text-xs text-ink-soft">Weight in kg</p>
      {sel ? (
        <div className="pointer-events-none absolute right-2 top-2 rounded-lg bg-ink px-3 py-2 text-xs text-on-ink">
          {sel.date}: {sel.weightKg} kg{sel.heightCm ? ` · ${sel.heightCm} cm` : ""}
        </div>
      ) : null}
    </div>
  );
}
