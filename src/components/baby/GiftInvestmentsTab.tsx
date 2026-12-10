"use client";

import { useState, useTransition } from "react";
import {
  COMPOUNDING,
  INSTRUMENTS,
  analyseFixed,
  analyseFlexible,
  defaultInvestmentData,
  giftTotals,
  investmentSummary,
  investedByEvent,
  summariseByEvent,
  yearsLabel,
  type ChildGiftRow,
  type ChildInvestmentRow,
  type Flow,
  type InvestMode,
  type Verdict,
} from "@/lib/baby-gifts";
import { compactINR, newId } from "@/lib/baby";
import { addChildInvestment, deleteChildInvestment, updateChildInvestment } from "@/lib/actions/baby-gifts";
import { todayIsoDate } from "@/lib/dates";
import { formatINR } from "@/lib/finance";
import { formatEntryDate } from "@/components/house/fields";
import { Badge } from "@/components/ui";
import { Field, NumInput, Section, Stat } from "@/components/baby/ui";

const OTHER_INSTRUMENT = "Other";
const GENERAL = "";
const isPresetInstrument = (v: string) => INSTRUMENTS.some((i) => i.id === v);

type Draft = Omit<ChildInvestmentRow, "id" | "amount"> & { id: string | null; amount: number | null; customInstrument: string };

function blank(event = GENERAL): Draft {
  return {
    id: null,
    event,
    instrument: INSTRUMENTS[0].id,
    customInstrument: "",
    institution: "",
    mode: "fixed",
    startDate: todayIsoDate(),
    amount: null,
    closed: false,
    note: "",
    data: defaultInvestmentData(),
  };
}

function toRow(d: Draft): ChildInvestmentRow {
  return {
    id: d.id ?? "draft",
    event: d.event,
    instrument: d.instrument === OTHER_INSTRUMENT ? d.customInstrument.trim() || OTHER_INSTRUMENT : d.instrument,
    institution: d.institution,
    mode: d.mode,
    startDate: d.startDate,
    amount: d.amount ?? 0,
    closed: d.closed,
    note: d.note,
    data: d.data,
  };
}

function pct(v: number | null, digits = 1) {
  return v === null ? "—" : `${v >= 0 ? "" : "−"}${Math.abs(v).toFixed(digits)}%`;
}

function VerdictCard({ verdict }: { verdict: Verdict }) {
  const border =
    verdict.tone === "safe" ? "border-safe/40" : verdict.tone === "debt" ? "border-coral/50" : verdict.tone === "tight" ? "border-warn/50" : "border-line";
  return (
    <div className={`rounded-xl border bg-paper-deep/40 p-3 ${border}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-ink-soft">Verdict</span>
        <Badge tone={verdict.tone}>
          {verdict.tone === "safe" ? "✓ " : verdict.tone === "debt" ? "✕ " : verdict.tone === "tight" ? "! " : ""}
          {verdict.title}
        </Badge>
      </div>
      <p className="mt-2 text-sm text-ink">{verdict.detail}</p>
      {verdict.tips.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ink-soft">
          {verdict.tips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-ink-soft">{label}</p>
      <p className="truncate font-mono text-sm font-semibold text-ink">{value}</p>
      {note ? <p className="text-[11px] text-ink-soft">{note}</p> : null}
    </div>
  );
}

function Analysis({ inv, today, gender }: { inv: ChildInvestmentRow; today: string; gender: string }) {
  if (inv.amount <= 0) return <p className="text-sm text-ink-soft">Enter the amount to see the projection.</p>;
  if (inv.mode === "fixed") {
    const r = analyseFixed(inv, today, gender);
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Figure label={`Matures ${formatEntryDate(r.maturityDate)}`} value={formatINR(r.maturity)} note={`interest ${compactINR(r.interest)}`} />
          <Figure
            label={inv.data.taxPct ? `After ${inv.data.taxPct}% tax` : "After tax"}
            value={formatINR(r.maturityAfterTax)}
            note={r.tax ? `tax ${compactINR(r.tax)}` : "no tax entered"}
          />
          <Figure label="Worth in today's money" value={formatINR(r.maturityReal)} note={`at ${inv.data.inflationPct}% inflation`} />
          <Figure label="Real return / year" value={pct(r.realPct)} note={`${r.effectivePct.toFixed(2)}% effective − inflation`} />
        </div>
        {!inv.closed && r.maturityDate > today ? (
          <p className="text-xs text-ink-soft">Value today (interest so far): {formatINR(r.valueToday)}</p>
        ) : null}
        <VerdictCard verdict={r.verdict} />
      </div>
    );
  }
  const r = analyseFlexible(inv, today);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Figure label="Put in" value={formatINR(r.invested)} note={r.withdrawn ? `taken out ${compactINR(r.withdrawn)}` : undefined} />
        <Figure
          label={r.holding ? "Worth now" : "Fully withdrawn"}
          value={formatINR(r.holding || r.withdrawn)}
          note={`over ${yearsLabel(r.years)}`}
        />
        <Figure
          label="Profit"
          value={`${r.gain >= 0 ? "+" : "−"}${formatINR(Math.abs(r.gain))}`}
          note={`${pct(r.absolutePct)} overall${inv.data.taxPct ? ` · ${compactINR(r.gainAfterTax)} after tax` : ""}`}
        />
        <Figure label="Per year (XIRR)" value={pct(r.xirrPct)} note={r.realPct === null ? undefined : `${pct(r.realPct)} after inflation`} />
      </div>
      {r.timeline.length > 1 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[26rem] text-xs">
            <thead>
              <tr className="border-b border-line text-left text-ink-soft">
                <th className="py-1.5 font-medium">Date</th>
                <th className="py-1.5 font-medium">How</th>
                <th className="py-1.5 text-right font-medium">Amount</th>
                <th className="py-1.5 pl-3 font-medium">Note</th>
              </tr>
            </thead>
            <tbody>
              {r.timeline.map((t, i) => (
                <tr key={i} className="border-b border-line/50">
                  <td className="py-1.5 text-ink-soft">{formatEntryDate(t.date)}</td>
                  <td className={`py-1.5 ${t.type === "withdraw" ? "text-safe" : t.type === "value" ? "text-ink" : "text-ink-soft"}`}>
                    {t.type === "invest" ? "Invested" : t.type === "withdraw" ? "Withdrew" : "Value now"}
                  </td>
                  <td className="py-1.5 text-right font-mono text-ink">{formatINR(t.amount)}</td>
                  <td className="py-1.5 pl-3 text-ink-soft">{t.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {r.holding > 0 || r.withdrawn > 0 ? (
        <p className="text-xs text-ink-soft">
          To keep pace with {inv.data.inflationPct}% inflation it needed to be worth {formatINR(Math.max(0, r.inflationTarget))} now; a {inv.data.benchmarkPct}% FD would be{" "}
          {formatINR(Math.max(0, r.benchmarkValue))}.
        </p>
      ) : null}
      <VerdictCard verdict={r.verdict} />
    </div>
  );
}

export function GiftInvestmentsTab({
  childId,
  childName,
  gender,
  gifts,
  investments,
  initialEvent,
  onChanged,
  onOpenGifts,
}: {
  childId: string;
  childName: string;
  gender: string;
  gifts: ChildGiftRow[];
  investments: ChildInvestmentRow[];
  initialEvent: string | null;
  onChanged: (message: string) => void;
  onOpenGifts: () => void;
}) {
  const today = todayIsoDate();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(() => blank(initialEvent ?? GENERAL));
  const [seenEvent, setSeenEvent] = useState(initialEvent);
  if (seenEvent !== initialEvent) {
    setSeenEvent(initialEvent);
    if (initialEvent !== null && !draft.id) setDraft({ ...draft, event: initialEvent });
  }
  const [eventFilter, setEventFilter] = useState<string | null>(null);

  const totals = giftTotals(gifts);
  const events = summariseByEvent(gifts).filter((e) => e.cash > 0);
  const atWork = investedByEvent(investments, today);
  const investedNow = [...atWork.values()].reduce((t, v) => t + v, 0);
  const summaries = investments.map((inv) => ({ inv, s: investmentSummary(inv, today, gender) }));
  const live = summaries.filter((x) => !x.inv.closed);
  const valueNow = live.reduce((t, x) => t + x.s.valueNow, 0);
  const projected = live.reduce((t, x) => t + x.s.projected, 0);
  const counts = { safe: 0, tight: 0, debt: 0, neutral: 0 };
  summaries.forEach((x) => (counts[x.s.verdict.tone] += 1));
  const overall: Verdict | null = summaries.length
    ? counts.debt > 0
      ? {
          tone: "debt",
          title: `${counts.debt} of ${summaries.length} investment${summaries.length === 1 ? "" : "s"} losing to inflation or in loss`,
          detail: "Review those below — the gift money is shrinking in real value there.",
          tips: [],
        }
      : counts.tight > 0
        ? {
            tone: "tight",
            title: "Safe, but some money only keeps pace",
            detail: `${counts.tight} investment${counts.tight === 1 ? " beats" : "s beat"} inflation by a thin margin. Fine for money needed soon; for long goals like education, a higher-growth option may serve better.`,
            tips: [],
          }
        : counts.safe > 0
          ? { tone: "safe", title: "Good financial thinking", detail: "Every investment is beating inflation in real terms.", tips: [] }
          : null
    : null;

  const shown = eventFilter === null ? summaries : summaries.filter((x) => x.inv.event === eventFilter);
  const eventName = (e: string) => e || "All gifts (not tied to an event)";

  function setInstrument(id: string) {
    const preset = INSTRUMENTS.find((i) => i.id === id);
    const data = { ...draft.data };
    if (id.startsWith("Sukanya") || id === "PPF") data.compounding = "yearly";
    setDraft({ ...draft, instrument: id, mode: preset ? preset.mode : draft.mode, data });
  }

  function setData(patch: Partial<Draft["data"]>) {
    setDraft({ ...draft, data: { ...draft.data, ...patch } });
  }

  function setFlow(id: string, patch: Partial<Flow>) {
    setData({ flows: draft.data.flows.map((f) => (f.id === id ? { ...f, ...patch } : f)) });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.amount || draft.amount <= 0) return setError("Enter the amount invested.");
    if (draft.instrument === OTHER_INSTRUMENT && !draft.customInstrument.trim()) return setError("Type where it is invested.");
    const row = toRow(draft);
    const { id: _id, ...input } = row;
    void _id;
    startTransition(async () => {
      const res = draft.id ? await updateChildInvestment(draft.id, input) : await addChildInvestment(childId, input);
      if ("error" in res) return setError(res.error);
      setError(null);
      setDraft(blank());
      onChanged(draft.id ? "Investment updated" : "Investment added");
    });
  }

  function edit(inv: ChildInvestmentRow) {
    setDraft({
      ...inv,
      instrument: isPresetInstrument(inv.instrument) ? inv.instrument : OTHER_INSTRUMENT,
      customInstrument: isPresetInstrument(inv.instrument) ? "" : inv.instrument,
    });
    setError(null);
    document.getElementById("baby-invest-form")?.scrollIntoView({ behavior: "smooth" });
  }

  function remove(id: string) {
    if (!confirm("Delete this investment record?")) return;
    startTransition(async () => {
      const res = await deleteChildInvestment(id);
      if ("error" in res) setError(res.error);
      else onChanged("Investment deleted");
    });
  }

  const preview = toRow(draft);
  const eventOptions = [...new Set([...events.map((e) => e.event), ...(draft.event ? [draft.event] : [])])];

  return (
    <div className="space-y-6">
      <Section
        title={`Where ${childName}'s gift money is invested`}
        description="Record where each event's cash went. Fixed options are projected to maturity with tax and inflation; flexible ones are judged on what actually came back."
        action={
          <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={onOpenGifts}>
            Back to gifts
          </button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Cash received" value={formatINR(totals.cash)} note={`${events.length} event${events.length === 1 ? "" : "s"} with cash`} />
          <Stat
            label="Invested now"
            value={formatINR(investedNow)}
            note={totals.cash > 0 ? `${Math.min(100, (investedNow / totals.cash) * 100).toFixed(0)}% of the cash` : undefined}
            tone={investedNow > 0 ? "good" : undefined}
          />
          <Stat
            label="Not invested yet"
            value={formatINR(Math.max(0, totals.cash - investedNow))}
            tone={totals.cash - investedNow > 0 ? "warn" : undefined}
            note={totals.cash - investedNow > 0 ? "idle cash loses value to inflation" : "all cash is working"}
          />
          <Stat
            label="Worth now → projected"
            value={`${compactINR(valueNow)} → ${compactINR(projected)}`}
            note="fixed options at maturity, after tax"
          />
        </div>
        {overall ? (
          <div className="mt-4">
            <VerdictCard verdict={overall} />
          </div>
        ) : null}
      </Section>

      <Section title="Event wise" description="Cash from each event and how much of it is invested. Click a row to see only its investments.">
        {events.length === 0 && investments.length === 0 ? (
          <p className="text-sm text-ink-soft">
            No cash gifts yet.{" "}
            <button type="button" className="text-mint hover:underline" onClick={onOpenGifts}>
              Add gifts first
            </button>
            .
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-soft">
                  <th className="py-2 pr-3 font-medium">Event</th>
                  <th className="py-2 pr-3 text-right font-medium">Cash received</th>
                  <th className="py-2 pr-3 text-right font-medium">Invested</th>
                  <th className="py-2 pr-3 text-right font-medium">Not invested</th>
                  <th className="py-2 pr-3 text-right font-medium">Worth now</th>
                  <th className="py-2 font-medium">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...events.map((e) => e.event), ...(atWork.has(GENERAL) || summaries.some((x) => x.inv.event === GENERAL) ? [GENERAL] : [])].map((ev) => {
                  const cash = events.find((e) => e.event === ev)?.cash ?? 0;
                  const inv = atWork.get(ev) ?? 0;
                  const worth = live.filter((x) => x.inv.event === ev).reduce((t, x) => t + x.s.valueNow, 0);
                  const active = eventFilter === ev;
                  return (
                    <tr
                      key={ev || "__general"}
                      className={`cursor-pointer border-b border-line/60 hover:bg-paper-deep/50 ${active ? "bg-paper-deep/60 font-semibold" : ""}`}
                      onClick={() => setEventFilter(active ? null : ev)}
                    >
                      <td className="py-2 pr-3 text-ink">{eventName(ev)}</td>
                      <td className="py-2 pr-3 text-right font-mono text-ink">{cash ? formatINR(cash) : "—"}</td>
                      <td className="py-2 pr-3 text-right font-mono text-ink">{inv ? formatINR(inv) : "—"}</td>
                      <td className={`py-2 pr-3 text-right font-mono ${cash - inv > 0 ? "text-warn" : "text-ink-soft"}`}>
                        {ev && cash ? formatINR(Math.max(0, cash - inv)) : "—"}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono text-ink">{worth ? formatINR(worth) : "—"}</td>
                      <td className="py-2 text-right">
                        {ev && cash - inv > 0 ? (
                          <button
                            type="button"
                            className="text-sm text-mint hover:underline"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDraft({ ...blank(ev), amount: Math.round(cash - inv) });
                              document.getElementById("baby-invest-form")?.scrollIntoView({ behavior: "smooth" });
                            }}
                          >
                            Invest
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title={draft.id ? "Edit investment" : "Add an investment"} description="The verdict updates as you type.">
        <form id="baby-invest-form" className="grid scroll-mt-24 gap-5 xl:grid-cols-[1fr_24rem]" onSubmit={submit}>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Money from event">
                <select className="field" value={draft.event} onChange={(e) => setDraft({ ...draft, event: e.target.value })}>
                  <option value={GENERAL}>All gifts (not tied to an event)</option>
                  {eventOptions.map((ev) => (
                    <option key={ev} value={ev}>
                      {ev}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Invested in">
                <select className="field" value={draft.instrument} onChange={(e) => setInstrument(e.target.value)}>
                  {INSTRUMENTS.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.id === OTHER_INSTRUMENT ? "Other (type your own)" : i.id}
                    </option>
                  ))}
                </select>
                {draft.instrument === OTHER_INSTRUMENT ? (
                  <input
                    className="field mt-2"
                    aria-label="Custom investment"
                    placeholder="e.g. Chit fund, Land"
                    maxLength={60}
                    value={draft.customInstrument}
                    onChange={(e) => setDraft({ ...draft, customInstrument: e.target.value })}
                  />
                ) : null}
              </Field>
              <Field label="Bank / fund / platform (optional)">
                <input className="field" value={draft.institution} maxLength={80} placeholder="SBI, HDFC MF, post office…" onChange={(e) => setDraft({ ...draft, institution: e.target.value })} />
              </Field>
            </div>

            <fieldset>
              <legend className="mb-1 text-xs text-ink-soft">Return type</legend>
              <div className="inline-flex rounded-xl border border-line p-1">
                {(["fixed", "flexible"] as InvestMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={draft.mode === m}
                    className={`rounded-lg px-3 py-1.5 text-sm ${draft.mode === m ? "bg-paper-deep font-semibold text-ink" : "text-ink-soft"}`}
                    onClick={() => setDraft({ ...draft, mode: m })}
                  >
                    {m === "fixed" ? "Fixed rate (FD, RD, PPF…)" : "Flexible (MF, stocks, gold…)"}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Invested on">
                <input className="field" type="date" required value={draft.startDate} onChange={(e) => setDraft({ ...draft, startDate: e.target.value })} />
              </Field>
              <Field label={draft.mode === "fixed" ? "Amount invested" : "First amount invested"}>
                <NumInput money value={draft.amount} onChange={(v) => setDraft({ ...draft, amount: v })} />
              </Field>
              {draft.mode === "fixed" ? (
                <>
                  <Field label="Interest rate">
                    <NumInput value={draft.data.ratePct} suffix="%" onChange={(v) => setData({ ratePct: v ?? 0 })} />
                  </Field>
                  <Field label="Tenure" hint={`${(draft.data.tenureMonths / 12).toFixed(1)} years`}>
                    <NumInput value={draft.data.tenureMonths} suffix="mo" step="1" onChange={(v) => setData({ tenureMonths: Math.max(1, Math.round(v ?? 1)) })} />
                  </Field>
                  <Field label="Compounding">
                    <select className="field" value={draft.data.compounding} onChange={(e) => setData({ compounding: e.target.value as Draft["data"]["compounding"] })}>
                      {COMPOUNDING.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </>
              ) : (
                <>
                  <Field label="Worth now (if still held)">
                    <NumInput money value={draft.data.currentValue || null} onChange={(v) => setData({ currentValue: v ?? 0 })} />
                  </Field>
                  <Field label="Value as on">
                    <input className="field" type="date" value={draft.data.valueDate || today} onChange={(e) => setData({ valueDate: e.target.value })} />
                  </Field>
                  <Field label="Compare with FD rate" hint="The safe alternative">
                    <NumInput value={draft.data.benchmarkPct} suffix="%" onChange={(v) => setData({ benchmarkPct: v ?? 0 })} />
                  </Field>
                </>
              )}
              <Field label="Inflation">
                <NumInput value={draft.data.inflationPct} suffix="%" onChange={(v) => setData({ inflationPct: v ?? 0 })} />
              </Field>
              <Field label={draft.mode === "fixed" ? "Tax on interest" : "Tax on profit"} hint="0 for tax-free (PPF, SSY)">
                <NumInput value={draft.data.taxPct} suffix="%" onChange={(v) => setData({ taxPct: v ?? 0 })} />
              </Field>
            </div>

            {draft.mode === "flexible" ? (
              <div className="rounded-xl border border-line p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink">More money in and withdrawals</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn-secondary px-3 py-1.5 text-xs"
                      onClick={() => setData({ flows: [...draft.data.flows, { id: newId(), date: today, type: "invest", amount: 0, note: "" }] })}
                    >
                      + Added more
                    </button>
                    <button
                      type="button"
                      className="btn-secondary px-3 py-1.5 text-xs"
                      onClick={() => setData({ flows: [...draft.data.flows, { id: newId(), date: today, type: "withdraw", amount: 0, note: "" }] })}
                    >
                      + Withdrew
                    </button>
                  </div>
                </div>
                {draft.data.flows.length === 0 ? (
                  <p className="text-xs text-ink-soft">Add top-ups (SIP, more gift money) and each redemption with its date to get the true yearly return.</p>
                ) : (
                  <ul className="space-y-2">
                    {draft.data.flows.map((f) => (
                      <li key={f.id} className="grid items-start gap-2 sm:grid-cols-[8rem_9rem_1fr_1fr_auto]">
                        <select className="field" aria-label="In or out" value={f.type} onChange={(e) => setFlow(f.id, { type: e.target.value as Flow["type"] })}>
                          <option value="invest">Added</option>
                          <option value="withdraw">Withdrew</option>
                        </select>
                        <input className="field" type="date" aria-label="Date" value={f.date} onChange={(e) => setFlow(f.id, { date: e.target.value })} />
                        <NumInput ariaLabel="Amount" value={f.amount || null} onChange={(v) => setFlow(f.id, { amount: v ?? 0 })} />
                        <input className="field" aria-label="Note" placeholder="Note" value={f.note} onChange={(e) => setFlow(f.id, { note: e.target.value })} />
                        <button
                          type="button"
                          className="px-2 py-2 text-sm text-coral hover:underline"
                          onClick={() => setData({ flows: draft.data.flows.filter((x) => x.id !== f.id) })}
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={draft.closed} onChange={(e) => setDraft({ ...draft, closed: e.target.checked })} />
                {draft.mode === "fixed" ? "Matured / closed" : "Fully withdrawn"}
              </label>
              <Field label="Notes (optional)">
                <input className="field" value={draft.note} maxLength={300} placeholder="FD number, folio, nominee…" onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
              </Field>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" className="btn-primary px-4 py-2 text-sm" disabled={pending}>
                {draft.id ? "Update investment" : "Save investment"}
              </button>
              {draft.id ? (
                <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => setDraft(blank())}>
                  Cancel
                </button>
              ) : null}
              {error ? (
                <p role="alert" className="text-sm text-coral">
                  {error}
                </p>
              ) : null}
            </div>
          </div>

          <aside className="rounded-xl bg-paper-deep/40 p-4" aria-live="polite">
            <p className="mb-3 text-sm font-semibold text-ink">Live check</p>
            <Analysis inv={preview} today={today} gender={gender} />
          </aside>
        </form>
      </Section>

      <Section
        title={eventFilter === null ? "All investments" : `Investments — ${eventName(eventFilter)}`}
        action={
          eventFilter !== null ? (
            <button type="button" className="text-sm text-mint hover:underline" onClick={() => setEventFilter(null)}>
              Show all
            </button>
          ) : null
        }
      >
        {shown.length === 0 ? (
          <p className="text-sm text-ink-soft">No investments recorded yet.</p>
        ) : (
          <ul className="space-y-4">
            {shown.map(({ inv }) => (
              <li key={inv.id} className="rounded-xl border border-line p-4">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {inv.instrument}
                      {inv.institution ? <span className="font-normal text-ink-soft"> · {inv.institution}</span> : null}
                    </p>
                    <p className="text-xs text-ink-soft">
                      {eventName(inv.event)} · {formatINR(inv.amount)} on {formatEntryDate(inv.startDate)} ·{" "}
                      {inv.mode === "fixed"
                        ? `${inv.data.ratePct}% for ${yearsLabel(inv.data.tenureMonths / 12)}`
                        : "flexible"}
                      {inv.closed ? (inv.mode === "fixed" ? " · matured" : " · fully withdrawn") : ""}
                      {inv.note ? ` · ${inv.note}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <button type="button" className="text-sm text-mint hover:underline" onClick={() => edit(inv)}>
                      Edit
                    </button>
                    <button type="button" className="text-sm text-coral hover:underline" disabled={pending} onClick={() => remove(inv.id)}>
                      Delete
                    </button>
                  </div>
                </div>
                <Analysis inv={inv} today={today} gender={gender} />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
