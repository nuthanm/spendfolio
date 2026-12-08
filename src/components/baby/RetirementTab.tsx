"use client";

import { analyseRetirement, compactINR, type ChildPlanData } from "@/lib/baby";
import { formatINR } from "@/lib/finance";
import { ProgressBar } from "@/components/ui";
import { Field, NumInput, Section, Stat } from "@/components/baby/ui";

type Props = {
  plan: ChildPlanData;
  onChange: (updater: (prev: ChildPlanData) => ChildPlanData) => void;
};

export function RetirementTab({ plan, onChange }: Props) {
  const r = plan.retirement;
  const res = analyseRetirement(r);

  function set(patch: Partial<ChildPlanData["retirement"]>) {
    onChange((prev) => ({ ...prev, retirement: { ...prev.retirement, ...patch } }));
  }

  return (
    <div className="space-y-6">
      <Section
        title="Retirement fund for your child"
        description={`${formatINR(r.monthlyToday)} a month today becomes ${formatINR(res.monthlyThen)} a month in ${r.yearsFromNow} years at ${r.inflationPct}% inflation. The corpus below pays that, rising with inflation, for ${r.yearsInRetirement} years.`}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label={`Monthly need in ${r.yearsFromNow} years`} value={compactINR(res.monthlyThen)} note={`today ${compactINR(r.monthlyToday)}`} />
          <Stat label="Corpus required" value={compactINR(res.corpus)} note={`for ${r.yearsInRetirement} years of income`} />
          <Stat label="Invest every month" value={formatINR(res.monthly)} note={`at ${r.preReturnPct}% for ${r.yearsFromNow} years`} tone="warn" />
          <Stat label="Or one lump sum today" value={compactINR(res.lumpSum)} note="left to grow untouched" tone="good" />
        </div>
        <div className="mt-4 flex items-center gap-3">
          <div className="flex-1">
            <ProgressBar value={res.pct} label="Retirement corpus funded" />
          </div>
          <span className="font-mono text-xs text-ink-soft">
            {res.pct.toFixed(1)}% · {compactINR(res.saved)} saved
          </span>
        </div>
      </Section>

      <Section title="Assumptions" description="Change any number; everything above recalculates.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Monthly income wanted (today's value)">
            <NumInput money value={r.monthlyToday} onChange={(v) => set({ monthlyToday: v ?? 0 })} />
          </Field>
          <Field label="Years from now">
            <NumInput value={r.yearsFromNow} step="1" onChange={(v) => set({ yearsFromNow: Math.max(1, Math.round(v ?? 1)) })} />
          </Field>
          <Field label="Inflation">
            <NumInput value={r.inflationPct} suffix="%" onChange={(v) => set({ inflationPct: v ?? 0 })} />
          </Field>
          <Field label="Years the income must last">
            <NumInput value={r.yearsInRetirement} step="1" onChange={(v) => set({ yearsInRetirement: Math.max(1, Math.round(v ?? 1)) })} />
          </Field>
          <Field label="Return while saving" hint="Long horizon, growth assets">
            <NumInput value={r.preReturnPct} suffix="%" onChange={(v) => set({ preReturnPct: v ?? 0 })} />
          </Field>
          <Field label="Return after retirement" hint="Safer mix while drawing income">
            <NumInput value={r.postReturnPct} suffix="%" onChange={(v) => set({ postReturnPct: v ?? 0 })} />
          </Field>
          <Field label="Already saved for this">
            <NumInput money value={r.saved} onChange={(v) => set({ saved: v ?? 0 })} />
          </Field>
        </div>
      </Section>
    </div>
  );
}
