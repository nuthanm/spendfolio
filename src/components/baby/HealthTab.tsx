"use client";

import { useState } from "react";
import {
  addDays,
  defaultVaccines,
  newId,
  type ChildDetails,
  type ChildPlanData,
  type Vaccine,
} from "@/lib/baby";
import { daysUntil } from "@/lib/finance";
import { todayIsoDate } from "@/lib/dates";
import { Badge, ProgressBar, type Tone } from "@/components/ui";
import { Field, NumInput, Section } from "@/components/baby/ui";
import { GrowthChart } from "@/components/baby/charts";

type Props = {
  details: ChildDetails;
  plan: ChildPlanData;
  onDetails: (updater: (prev: ChildDetails) => ChildDetails) => void;
  onPlan: (updater: (prev: ChildPlanData) => ChildPlanData) => void;
};

export function vaccineState(v: Vaccine, dob: string): { tone: Tone; label: string; due: string } {
  const due = dob ? addDays(dob, v.ageDays) : "";
  if (v.doneOn) return { tone: "safe", label: `✓ Given ${v.doneOn}`, due };
  if (!due) return { tone: "neutral", label: "Set date of birth", due };
  const days = daysUntil(due) ?? 0;
  if (days < 0) return { tone: "debt", label: `Overdue by ${-days} days`, due };
  if (days <= 30) return { tone: "tight", label: `Due in ${days} days`, due };
  return { tone: "neutral", label: "Upcoming", due };
}

export function HealthTab({ details, plan, onDetails, onPlan }: Props) {
  const [label, setLabel] = useState("");
  const [ageDays, setAgeDays] = useState<number | null>(null);
  const [gDate, setGDate] = useState(todayIsoDate());
  const [gWeight, setGWeight] = useState<number | null>(null);
  const [gHeight, setGHeight] = useState<number | null>(null);

  const done = plan.vaccines.filter((v) => v.doneOn).length;
  const pct = plan.vaccines.length ? (done / plan.vaccines.length) * 100 : 0;

  function setVaccine(id: string, patch: Partial<Vaccine>) {
    onPlan((prev) => ({ ...prev, vaccines: prev.vaccines.map((v) => (v.id === id ? { ...v, ...patch } : v)) }));
  }

  return (
    <div className="space-y-6">
      <Section
        title="Vaccination schedule"
        description="A simplified IAP schedule with due dates from the date of birth. Confirm every dose with your paediatrician; edit or add as advised."
        action={
          <button
            type="button"
            className="btn-secondary px-3 py-2 text-sm"
            onClick={() => {
              if (confirm("Replace the list with the default schedule? Given dates will be cleared.")) {
                onPlan((prev) => ({ ...prev, vaccines: defaultVaccines() }));
              }
            }}
          >
            Reset schedule
          </button>
        }
      >
        <div className="mb-4 flex items-center gap-3">
          <div className="flex-1">
            <ProgressBar value={pct} label="Vaccines given" />
          </div>
          <span className="font-mono text-xs text-ink-soft">
            {done} of {plan.vaccines.length} given
          </span>
        </div>
        <ul className="divide-y divide-line/70">
          {plan.vaccines.map((v) => {
            const state = vaccineState(v, details.dob);
            return (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4"
                    checked={Boolean(v.doneOn)}
                    onChange={(e) => setVaccine(v.id, { doneOn: e.target.checked ? todayIsoDate() : "" })}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm text-ink">{v.label}</span>
                    <span className="block text-xs text-ink-soft">{state.due ? `Due ${state.due}` : "Due date needs the date of birth"}</span>
                  </span>
                </label>
                <div className="flex items-center gap-2">
                  {v.doneOn ? (
                    <input
                      className="field w-40 text-sm"
                      type="date"
                      aria-label="Date given"
                      value={v.doneOn}
                      onChange={(e) => setVaccine(v.id, { doneOn: e.target.value })}
                    />
                  ) : null}
                  <Badge tone={state.tone}>{state.label}</Badge>
                  <button
                    type="button"
                    className="px-1 text-sm text-coral hover:underline"
                    aria-label={`Delete ${v.label}`}
                    onClick={() => onPlan((prev) => ({ ...prev, vaccines: prev.vaccines.filter((x) => x.id !== v.id) }))}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-[1fr_10rem_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            if (!label.trim()) return;
            onPlan((prev) => ({
              ...prev,
              vaccines: [...prev.vaccines, { id: newId(), label: label.trim(), ageDays: Math.round(ageDays ?? 0), doneOn: "" }].sort(
                (a, b) => a.ageDays - b.ageDays,
              ),
            }));
            setLabel("");
            setAgeDays(null);
          }}
        >
          <Field label="Add a vaccine or check-up">
            <input className="field" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Meningococcal, JE, dental check…" />
          </Field>
          <Field label="Due at age (days)" hint="6 weeks = 42, 1 year = 365">
            <NumInput value={ageDays} step="1" onChange={setAgeDays} />
          </Field>
          <div className="flex items-end">
            <button className="btn-primary px-4 py-2 text-sm" type="submit">
              Add
            </button>
          </div>
        </form>
      </Section>

      <Section title="Growth log" description="Record weight and height at each check-up. The latest one shows as current weight in Baby details.">
        <GrowthChart entries={details.growth} />
        <ul className="mt-4 divide-y divide-line/70">
          {[...details.growth].reverse().map((g) => (
            <li key={g.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="text-ink">{g.date}</span>
              <span className="font-mono text-ink">
                {g.weightKg !== null ? `${g.weightKg} kg` : "—"} · {g.heightCm !== null ? `${g.heightCm} cm` : "—"}
              </span>
              <button
                type="button"
                className="text-coral hover:underline"
                onClick={() => onDetails((prev) => ({ ...prev, growth: prev.growth.filter((x) => x.id !== g.id) }))}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!gDate || (gWeight === null && gHeight === null)) return;
            onDetails((prev) => ({
              ...prev,
              growth: [...prev.growth, { id: newId(), date: gDate, weightKg: gWeight, heightCm: gHeight }].sort((a, b) =>
                a.date.localeCompare(b.date),
              ),
            }));
            setGWeight(null);
            setGHeight(null);
          }}
        >
          <Field label="Date">
            <input className="field" type="date" value={gDate} onChange={(e) => setGDate(e.target.value)} />
          </Field>
          <Field label="Weight">
            <NumInput value={gWeight} suffix="kg" onChange={setGWeight} />
          </Field>
          <Field label="Height">
            <NumInput value={gHeight} suffix="cm" onChange={setGHeight} />
          </Field>
          <div className="flex items-end">
            <button className="btn-primary px-4 py-2 text-sm" type="submit">
              Add measurement
            </button>
          </div>
        </form>
      </Section>
    </div>
  );
}
