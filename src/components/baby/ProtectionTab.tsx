"use client";

import { useState } from "react";
import {
  POLICY_KINDS,
  analyseProtection,
  compactINR,
  newId,
  type ChildDetails,
  type ChildPlanData,
  type Policy,
} from "@/lib/baby";
import { daysUntil, formatINR } from "@/lib/finance";
import { todayIsoDate } from "@/lib/dates";
import { Field, GoalBar, NumInput, Section, Stat } from "@/components/baby/ui";

type Props = {
  details: ChildDetails;
  plan: ChildPlanData;
  onChange: (updater: (prev: ChildPlanData) => ChildPlanData) => void;
};

const blankPolicy = (): Policy => ({
  id: newId(),
  kind: "health",
  insurer: "",
  policyNo: "",
  lifeCovered: "",
  cover: 0,
  annualPremium: 0,
  renewalDate: "",
  nominee: "",
  note: "",
});

export function ProtectionTab({ details, plan, onChange }: Props) {
  const p = plan.protection;
  const result = analyseProtection(p, todayIsoDate());
  const [editing, setEditing] = useState<Policy | null>(null);
  const who = details.name || (details.gender === "girl" ? "your daughter" : details.gender === "boy" ? "your son" : "your child");

  function setProt(patch: Partial<ChildPlanData["protection"]>) {
    onChange((prev) => ({ ...prev, protection: { ...prev.protection, ...patch } }));
  }

  function savePolicy(policy: Policy) {
    const exists = p.policies.some((x) => x.id === policy.id);
    setProt({ policies: exists ? p.policies.map((x) => (x.id === policy.id ? policy : x)) : [...p.policies, policy] });
    setEditing(null);
  }

  const renewalDays = result.nextRenewal ? daysUntil(result.nextRenewal.renewalDate) : null;

  return (
    <div className="space-y-6">
      <Section
        title="Protection targets"
        description={`Health cover pays ${who}'s hospital bills. Term cover is taken on the earning parent's life so the plan survives if income stops.`}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Health cover in place" value={compactINR(result.healthCover)} note={`target ${compactINR(p.healthTargetToday)} today`} />
          <Stat label="Term cover in place" value={compactINR(result.termCover)} note={`target ${compactINR(p.termTargetToday)} today`} />
          <Stat label="Yearly premiums" value={compactINR(result.annualPremium)} note={`${p.policies.length} policies`} />
          <Stat
            label="Next renewal"
            value={result.nextRenewal ? result.nextRenewal.renewalDate : "—"}
            note={result.nextRenewal ? `${result.nextRenewal.insurer || "Policy"} · in ${renewalDays} days` : "Add a renewal date"}
            tone={renewalDays !== null && renewalDays <= 30 ? "warn" : undefined}
          />
        </div>

        <div className="mt-5 space-y-5">
          <GoalBar
            label="Health cover"
            saved={result.healthCover}
            required={p.healthTargetToday}
            color="var(--goal-1)"
            note={`To match today's ${compactINR(p.healthTargetToday)} in ${p.horizonYears} years at ${p.healthInflationPct}% medical inflation you will need ${compactINR(result.healthFuture)}.`}
          />
          <GoalBar
            label="Term life cover"
            saved={result.termCover}
            required={p.termTargetToday}
            color="var(--goal-4)"
            note={`To match today's ${compactINR(p.termTargetToday)} in ${p.horizonYears} years at ${p.termInflationPct}% inflation you will need ${compactINR(result.termFuture)}.`}
          />
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Health cover target (today)">
            <NumInput money value={p.healthTargetToday} onChange={(v) => setProt({ healthTargetToday: v ?? 0 })} />
          </Field>
          <Field label="Medical inflation">
            <NumInput value={p.healthInflationPct} suffix="%" onChange={(v) => setProt({ healthInflationPct: v ?? 0 })} />
          </Field>
          <Field label="Term cover target (today)">
            <NumInput money value={p.termTargetToday} onChange={(v) => setProt({ termTargetToday: v ?? 0 })} />
          </Field>
          <Field label="General inflation">
            <NumInput value={p.termInflationPct} suffix="%" onChange={(v) => setProt({ termInflationPct: v ?? 0 })} />
          </Field>
          <Field label="Review in (years)">
            <NumInput value={p.horizonYears} step="1" onChange={(v) => setProt({ horizonYears: Math.max(1, Math.round(v ?? 1)) })} />
          </Field>
        </div>
      </Section>

      <Section
        title="Policies"
        description="Add each health, term, or accident policy. Covers of the same kind add up against the target."
        action={
          <button type="button" className="btn-primary px-4 py-2 text-sm" onClick={() => setEditing(blankPolicy())}>
            Add policy
          </button>
        }
      >
        {editing ? <PolicyForm policy={editing} onSave={savePolicy} onCancel={() => setEditing(null)} /> : null}
        {p.policies.length === 0 && !editing ? (
          <p className="text-sm text-ink-soft">No policies yet.</p>
        ) : (
          <ul className="divide-y divide-line/70">
            {p.policies.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-ink">
                    {POLICY_KINDS.find((k) => k.id === x.kind)?.label} · {x.insurer || "Insurer not set"}
                  </p>
                  <p className="text-xs text-ink-soft">
                    {[
                      x.lifeCovered && `covers ${x.lifeCovered}`,
                      x.policyNo && `#${x.policyNo}`,
                      x.nominee && `nominee ${x.nominee}`,
                      x.renewalDate && `renews ${x.renewalDate}`,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-mono text-sm text-ink">{compactINR(x.cover)}</p>
                    <p className="text-xs text-ink-soft">{formatINR(x.annualPremium)}/yr</p>
                  </div>
                  <button type="button" className="text-sm text-mint hover:underline" onClick={() => setEditing(x)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="text-sm text-coral hover:underline"
                    onClick={() => setProt({ policies: p.policies.filter((y) => y.id !== x.id) })}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function PolicyForm({ policy, onSave, onCancel }: { policy: Policy; onSave: (p: Policy) => void; onCancel: () => void }) {
  const [form, setForm] = useState(policy);
  const set = <K extends keyof Policy>(k: K, v: Policy[K]) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <form
      className="mb-4 grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-2 lg:grid-cols-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(form);
      }}
    >
      <Field label="Type">
        <select className="field" value={form.kind} onChange={(e) => set("kind", e.target.value as Policy["kind"])}>
          {POLICY_KINDS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Insurer">
        <input className="field" value={form.insurer} onChange={(e) => set("insurer", e.target.value)} />
      </Field>
      <Field label="Policy number">
        <input className="field" value={form.policyNo} onChange={(e) => set("policyNo", e.target.value)} />
      </Field>
      <Field label="Life covered">
        <input className="field" value={form.lifeCovered} placeholder="Baby / Father / Family floater" onChange={(e) => set("lifeCovered", e.target.value)} />
      </Field>
      <Field label="Cover (sum insured)">
        <NumInput money value={form.cover} onChange={(v) => set("cover", v ?? 0)} />
      </Field>
      <Field label="Premium per year">
        <NumInput money value={form.annualPremium} onChange={(v) => set("annualPremium", v ?? 0)} />
      </Field>
      <Field label="Renewal date">
        <input className="field" type="date" value={form.renewalDate} onChange={(e) => set("renewalDate", e.target.value)} />
      </Field>
      <Field label="Nominee">
        <input className="field" value={form.nominee} onChange={(e) => set("nominee", e.target.value)} />
      </Field>
      <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
        <button type="submit" className="btn-primary px-4 py-2 text-sm">
          Keep policy
        </button>
        <button type="button" className="btn-secondary px-4 py-2 text-sm" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
