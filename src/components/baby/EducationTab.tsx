"use client";

import { useState } from "react";
import {
  EDUCATION_GROUPS,
  ageInYears,
  analyseStage,
  compactINR,
  defaultEducationStages,
  newId,
  yearAtAge,
  type ChildDetails,
  type ChildPlanData,
  type CostBasis,
  type EducationGroup,
  type EducationStage,
} from "@/lib/baby";
import { formatINR } from "@/lib/finance";
import { ProgressBar } from "@/components/ui";
import { Field, NumInput, Section, Stat, StatusBadge } from "@/components/baby/ui";
import { EducationTimeline } from "@/components/baby/charts";

type Props = {
  details: ChildDetails;
  plan: ChildPlanData;
  onChange: (updater: (prev: ChildPlanData) => ChildPlanData) => void;
};

const BASIS_OPTIONS: { id: CostBasis; label: string }[] = [
  { id: "min", label: "Min" },
  { id: "avg", label: "Average" },
  { id: "max", label: "Max" },
];

export function EducationTab({ details, plan, onChange }: Props) {
  const age = ageInYears(details.dob);
  const edu = plan.education;
  const results = edu.stages.map((s) => analyseStage(s, edu, age));
  const active = results.filter((r) => r.status !== "done");
  const required = active.reduce((t, r) => t + r.required, 0);
  const saved = active.reduce((t, r) => t + r.saved, 0);
  const monthly = active.reduce((t, r) => t + r.monthly, 0);
  const pct = required > 0 ? (saved / required) * 100 : 0;
  const freeCount = active.filter((r) => r.status === "free").length;

  function setEdu(patch: Partial<ChildPlanData["education"]>) {
    onChange((prev) => ({ ...prev, education: { ...prev.education, ...patch } }));
  }
  function setStage(id: string, patch: Partial<EducationStage>) {
    onChange((prev) => ({
      ...prev,
      education: {
        ...prev.education,
        stages: prev.education.stages.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      },
    }));
  }
  function removeStage(id: string) {
    onChange((prev) => ({
      ...prev,
      education: { ...prev.education, stages: prev.education.stages.filter((s) => s.id !== id) },
    }));
  }

  return (
    <div className="space-y-6">
      <Section
        title="Education fund"
        description={`Fees are in today's money per year; each class is inflated to the year it starts. Planning on the ${
          edu.basis === "avg" ? "average of min and max" : edu.basis === "min" ? "minimum" : "maximum"
        }.`}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Total needed (future value)" value={compactINR(required)} note={`${active.length} classes / stages ahead`} />
          <Stat label="Saved so far" value={compactINR(saved)} note={`${freeCount} marked freedom`} tone={saved > 0 ? "good" : undefined} />
          <Stat label="Left to arrange" value={compactINR(Math.max(0, required - saved))} note={`${pct.toFixed(1)}% achieved`} />
          <Stat label="Invest every month" value={compactINR(monthly)} note={`at ${edu.returnPct}% expected return`} tone="warn" />
        </div>
        <div className="mt-4">
          <ProgressBar value={pct} label="Education fund achieved" />
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Field label="Education inflation" hint="School fees in India rise ~8–12% a year">
            <NumInput value={edu.inflationPct} suffix="%" onChange={(v) => setEdu({ inflationPct: v ?? 0 })} />
          </Field>
          <Field label="Expected return on savings" hint="Used to work out the monthly amount">
            <NumInput value={edu.returnPct} suffix="%" onChange={(v) => setEdu({ returnPct: v ?? 0 })} />
          </Field>
          <Field label="Plan on">
            <div className="flex gap-1 rounded-xl border border-line bg-white/40 p-1" role="radiogroup" aria-label="Plan on">
              {BASIS_OPTIONS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={edu.basis === o.id}
                  data-active={edu.basis === o.id}
                  className="min-h-9 flex-1 rounded-lg text-sm text-ink-soft data-[active=true]:bg-paper-deep data-[active=true]:font-semibold data-[active=true]:text-ink"
                  onClick={() => setEdu({ basis: o.id })}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </Field>
        </div>
      </Section>

      <Section title="Cost by class" description="Bar height is the future cost; the filled part is what is already saved.">
        <EducationTimeline results={results} age={age} dob={details.dob} />
      </Section>

      <Section
        title="Class-by-class plan"
        description="Edit the min and max yearly fees for your school or college, add what is saved, and tick Freedom once the money is ready."
        action={
          <button
            type="button"
            className="btn-secondary px-3 py-2 text-sm"
            onClick={() => {
              if (confirm("Replace all classes with the default list? Saved amounts will be cleared.")) {
                setEdu({ stages: defaultEducationStages() });
              }
            }}
          >
            Reset to default classes
          </button>
        }
      >
        <div className="space-y-6">
          {EDUCATION_GROUPS.map((group) => {
            const rows = results.filter((r) => r.stage.group === group.id);
            if (rows.length === 0) return null;
            const gReq = rows.filter((r) => r.status !== "done").reduce((t, r) => t + r.required, 0);
            const gSaved = rows.filter((r) => r.status !== "done").reduce((t, r) => t + r.saved, 0);
            return (
              <div key={group.id}>
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2">
                  <h3 className="font-semibold text-ink">{group.label}</h3>
                  <p className="font-mono text-xs text-ink-soft">
                    {compactINR(gSaved)} of {compactINR(gReq)} · {gReq > 0 ? ((gSaved / gReq) * 100).toFixed(0) : 100}%
                  </p>
                </div>
                <ul className="space-y-3">
                  {rows.map((r) => {
                    const s = r.stage;
                    const startYear = yearAtAge(details.dob, s.startAge);
                    return (
                      <li
                        key={s.id}
                        className={`rounded-xl border p-3 ${r.status === "free" ? "border-safe/50 bg-safe/5" : "border-line/70 bg-white/40"}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <input
                            className="field max-w-64 font-semibold"
                            aria-label="Class or course"
                            value={s.label}
                            onChange={(e) => setStage(s.id, { label: e.target.value })}
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge status={r.status} />
                            <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-line px-2.5 text-sm text-ink">
                              <input
                                type="checkbox"
                                className="h-4 w-4"
                                checked={s.ready}
                                onChange={(e) => setStage(s.id, { ready: e.target.checked })}
                              />
                              Freedom (money ready)
                            </label>
                            <button
                              type="button"
                              className="px-2 py-1 text-sm text-coral hover:underline"
                              onClick={() => removeStage(s.id)}
                              aria-label={`Delete ${s.label}`}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                        <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                          <Field label="Starts at age" hint={startYear ? `Year ${startYear}` : undefined}>
                            <NumInput value={s.startAge} onChange={(v) => setStage(s.id, { startAge: v ?? 0 })} />
                          </Field>
                          <Field label="Years">
                            <NumInput value={s.years} min={1} step="1" onChange={(v) => setStage(s.id, { years: Math.max(1, Math.round(v ?? 1)) })} />
                          </Field>
                          <Field label="Min per year (today)">
                            <NumInput money value={s.minPerYear} onChange={(v) => setStage(s.id, { minPerYear: v ?? 0 })} />
                          </Field>
                          <Field label="Max per year (today)">
                            <NumInput money value={s.maxPerYear} onChange={(v) => setStage(s.id, { maxPerYear: v ?? 0 })} />
                          </Field>
                          <Field label="Saved for this">
                            <NumInput money value={s.saved} onChange={(v) => setStage(s.id, { saved: v ?? 0 })} />
                          </Field>
                          <div className="rounded-xl bg-paper-deep/60 px-3 py-2 text-xs text-ink-soft">
                            <p>
                              Future cost <span className="font-mono text-sm font-semibold text-ink">{compactINR(r.required)}</span>
                            </p>
                            <p className="mt-0.5">
                              Range {compactINR(r.requiredMin)} – {compactINR(r.requiredMax)}
                            </p>
                            <p className="mt-0.5">
                              {r.status === "free"
                                ? "Nothing more to save"
                                : r.status === "done"
                                  ? "Already completed"
                                  : `Save ${formatINR(r.monthly)}/month`}
                            </p>
                          </div>
                        </div>
                        <div className="mt-3 flex items-center gap-3">
                          <div className="flex-1">
                            <ProgressBar value={r.pct} size="sm" tone={r.status === "free" ? "safe" : "neutral"} label={`${s.label} funded`} />
                          </div>
                          <span className="w-12 text-right font-mono text-xs text-ink-soft">{r.pct.toFixed(0)}%</span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
        <AddStageForm
          onAdd={(stage) =>
            onChange((prev) => ({
              ...prev,
              education: {
                ...prev.education,
                stages: [...prev.education.stages, stage].sort((a, b) => a.startAge - b.startAge),
              },
            }))
          }
        />
      </Section>
    </div>
  );
}

function AddStageForm({ onAdd }: { onAdd: (stage: EducationStage) => void }) {
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<EducationGroup>("other");
  const [label, setLabel] = useState("");
  const [startAge, setStartAge] = useState<number | null>(18);
  const [years, setYears] = useState<number | null>(1);
  const [min, setMin] = useState<number | null>(null);
  const [max, setMax] = useState<number | null>(null);

  if (!open) {
    return (
      <button type="button" className="btn-primary mt-5 px-4 py-2 text-sm" onClick={() => setOpen(true)}>
        Add class or course
      </button>
    );
  }
  return (
    <form
      className="mt-5 grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-3 lg:grid-cols-7"
      onSubmit={(e) => {
        e.preventDefault();
        onAdd({
          id: newId(),
          group,
          label: label.trim() || "New course",
          startAge: startAge ?? 0,
          years: Math.max(1, Math.round(years ?? 1)),
          minPerYear: min ?? 0,
          maxPerYear: Math.max(min ?? 0, max ?? min ?? 0),
          saved: 0,
          ready: false,
          note: "",
        });
        setLabel("");
        setOpen(false);
      }}
    >
      <Field label="Group">
        <select className="field" value={group} onChange={(e) => setGroup(e.target.value as EducationGroup)}>
          {EDUCATION_GROUPS.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Class or course">
        <input className="field" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="MBA, NEET coaching…" />
      </Field>
      <Field label="Starts at age">
        <NumInput value={startAge} onChange={setStartAge} />
      </Field>
      <Field label="Years">
        <NumInput value={years} min={1} step="1" onChange={setYears} />
      </Field>
      <Field label="Min per year">
        <NumInput money value={min} onChange={setMin} />
      </Field>
      <Field label="Max per year">
        <NumInput money value={max} onChange={setMax} />
      </Field>
      <div className="flex items-end gap-2">
        <button type="submit" className="btn-primary px-4 py-2 text-sm">
          Add
        </button>
        <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
