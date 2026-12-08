"use client";

import {
  ageInYears,
  analyseGoal,
  compactINR,
  newId,
  yearAtAge,
  type ChildDetails,
  type ChildPlanData,
  type LifeGoal,
} from "@/lib/baby";
import { formatINR } from "@/lib/finance";
import { ProgressBar } from "@/components/ui";
import { Field, NumInput, Section, StatusBadge } from "@/components/baby/ui";

type Props = {
  details: ChildDetails;
  plan: ChildPlanData;
  onChange: (updater: (prev: ChildPlanData) => ChildPlanData) => void;
};

export function GoalsTab({ details, plan, onChange }: Props) {
  const age = ageInYears(details.dob);

  function setGoal(id: string, patch: Partial<LifeGoal>) {
    onChange((prev) => ({ ...prev, goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) }));
  }

  return (
    <Section
      title="Marriage & life goals"
      description="Enter each goal in today's money. It is inflated to the age you choose, and the monthly amount assumes savings keep earning the expected return."
      action={
        <button
          type="button"
          className="btn-primary px-4 py-2 text-sm"
          onClick={() =>
            onChange((prev) => ({
              ...prev,
              goals: [
                ...prev.goals,
                {
                  id: newId(),
                  label: "New goal",
                  targetToday: 500000,
                  atAge: 18,
                  inflationPct: 6,
                  returnPct: 12,
                  saved: 0,
                  ready: false,
                  note: "",
                },
              ],
            }))
          }
        >
          Add goal
        </button>
      }
    >
      {plan.goals.length === 0 ? <p className="text-sm text-ink-soft">No goals yet. Add marriage, a first car, or a gift fund.</p> : null}
      <ul className="space-y-4">
        {plan.goals.map((g) => {
          const r = analyseGoal(g, age);
          const year = yearAtAge(details.dob, g.atAge);
          return (
            <li key={g.id} className={`rounded-xl border p-4 ${r.status === "free" ? "border-safe/50 bg-safe/5" : "border-line/70 bg-white/40"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  className="field max-w-64 font-semibold"
                  aria-label="Goal name"
                  value={g.label}
                  onChange={(e) => setGoal(g.id, { label: e.target.value })}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={r.status} />
                  <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-line px-2.5 text-sm text-ink">
                    <input type="checkbox" className="h-4 w-4" checked={g.ready} onChange={(e) => setGoal(g.id, { ready: e.target.checked })} />
                    Freedom (money ready)
                  </label>
                  <button
                    type="button"
                    className="px-2 py-1 text-sm text-coral hover:underline"
                    onClick={() => onChange((prev) => ({ ...prev, goals: prev.goals.filter((x) => x.id !== g.id) }))}
                  >
                    Delete
                  </button>
                </div>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <Field label="Amount (today's value)">
                  <NumInput money value={g.targetToday} onChange={(v) => setGoal(g.id, { targetToday: v ?? 0 })} />
                </Field>
                <Field label="At child's age" hint={year ? `Year ${year} · ${Math.max(0, r.yearsLeft).toFixed(1)} yrs away` : undefined}>
                  <NumInput value={g.atAge} onChange={(v) => setGoal(g.id, { atAge: v ?? 0 })} />
                </Field>
                <Field label="Inflation">
                  <NumInput value={g.inflationPct} suffix="%" onChange={(v) => setGoal(g.id, { inflationPct: v ?? 0 })} />
                </Field>
                <Field label="Expected return">
                  <NumInput value={g.returnPct} suffix="%" onChange={(v) => setGoal(g.id, { returnPct: v ?? 0 })} />
                </Field>
                <Field label="Saved so far">
                  <NumInput money value={g.saved} onChange={(v) => setGoal(g.id, { saved: v ?? 0 })} />
                </Field>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-paper-deep/60 px-3 py-2">
                  <p className="text-xs text-ink-soft">Needed then</p>
                  <p className="font-mono text-lg font-semibold text-ink">{compactINR(r.required)}</p>
                </div>
                <div className="rounded-xl bg-paper-deep/60 px-3 py-2">
                  <p className="text-xs text-ink-soft">Invest every month</p>
                  <p className="font-mono text-lg font-semibold text-ink">{formatINR(r.monthly)}</p>
                </div>
                <div className="rounded-xl bg-paper-deep/60 px-3 py-2">
                  <p className="text-xs text-ink-soft">Or one lump sum today</p>
                  <p className="font-mono text-lg font-semibold text-ink">{compactINR(r.lumpSum)}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex-1">
                  <ProgressBar value={r.pct} size="sm" tone={r.status === "free" ? "safe" : "neutral"} label={`${g.label} funded`} />
                </div>
                <span className="font-mono text-xs text-ink-soft">
                  {r.pct.toFixed(0)}% · {compactINR(r.gap)} left
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
