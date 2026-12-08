"use client";

import { useState, useTransition } from "react";
import {
  BABY_EXPENSE_CATEGORIES,
  OTHER_CATEGORY,
  isPresetCategory,
  OTHER_COLOR,
  categoryColorMap,
  compactINR,
  monthRange,
  totalsByCategory,
  totalsByMonth,
  type ChildExpenseRow,
} from "@/lib/baby";
import { addChildExpense, deleteChildExpense, updateChildExpense } from "@/lib/actions/baby-expenses";
import { defaultDateForMonth, formatMonthLabel } from "@/lib/dates";
import { formatINR } from "@/lib/finance";
import { MonthNavigator, formatEntryDate } from "@/components/house/fields";
import { Field, NumInput, Section, Stat } from "@/components/baby/ui";
import { DonutChart, MonthBars, TopCategories, type DonutSlice } from "@/components/baby/expense-charts";

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function shortMonth(key: string) {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-IN", { month: "short" }) + (m === 1 ? ` ${String(y).slice(2)}` : "");
}

/** Top six categories keep their colour; the rest fold into one grey "Other" slice. */
export function donutSlices(rows: ChildExpenseRow[], colors: Map<string, string>): DonutSlice[] {
  const slices: DonutSlice[] = [];
  let other = 0;
  for (const t of totalsByCategory(rows)) {
    const color = colors.get(t.category);
    if (color) slices.push({ key: t.category, label: t.category, amount: t.amount, color });
    else other += t.amount;
  }
  if (other > 0) slices.push({ key: "__other", label: "Everything else", amount: other, color: OTHER_COLOR });
  return slices;
}

/** `category` is the dropdown choice; `custom` holds the typed name when it is "Other". */
type Draft = { id: string | null; date: string; category: string; custom: string; amount: number | null; note: string };

export function ExpensesTab({
  childId,
  childName,
  expenses,
  monthKey,
  onMonthKey,
  onChanged,
}: {
  childId: string;
  childName: string;
  expenses: ChildExpenseRow[];
  monthKey: string;
  onMonthKey: (key: string) => void;
  onChanged: (message: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const blank = (): Draft => ({ id: null, date: defaultDateForMonth(monthKey), category: BABY_EXPENSE_CATEGORIES[0], custom: "", amount: null, note: "" });
  const [draft, setDraft] = useState<Draft>(blank);
  const [draftMonth, setDraftMonth] = useState(monthKey);
  // A new entry follows the month being viewed; an edit in progress keeps its own date.
  if (draftMonth !== monthKey) {
    setDraftMonth(monthKey);
    if (!draft.id && draft.date.slice(0, 7) !== monthKey) setDraft({ ...draft, date: defaultDateForMonth(monthKey) });
  }

  const colors = categoryColorMap(expenses);
  const byMonth = totalsByMonth(expenses);
  const monthRows = expenses.filter((e) => e.monthKey === monthKey);
  const monthTotal = byMonth.get(monthKey) ?? 0;
  const prevKey = monthRange(monthKey, 2)[0];
  const prevTotal = byMonth.get(prevKey) ?? 0;
  const change = prevTotal > 0 ? ((monthTotal - prevTotal) / prevTotal) * 100 : null;
  const allTotal = expenses.reduce((t, e) => t + e.amount, 0);
  const monthsWithData = [...byMonth.values()].filter((v) => v > 0);
  const avg = monthsWithData.length ? allTotal / monthsWithData.length : 0;
  const highest = [...byMonth.entries()].sort((a, b) => b[1] - a[1])[0];
  const last12 = monthRange(monthKey, 12);
  const overallTop = totalsByCategory(expenses).slice(0, 5);
  const monthTop = totalsByCategory(monthRows)[0];
  // Custom names already used, offered as suggestions so spelling stays consistent.
  const customUsed = [...new Set(expenses.map((e) => e.category).filter((c) => !isPresetCategory(c)))].sort();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (draft.amount === null || draft.amount <= 0) {
      setError("Enter an amount above zero.");
      return;
    }
    const category = draft.category === OTHER_CATEGORY ? draft.custom.trim() : draft.category;
    if (!category) {
      setError("Type a name for the Other category.");
      return;
    }
    const input = { date: draft.date, category, amount: draft.amount, note: draft.note };
    startTransition(async () => {
      const res = draft.id ? await updateChildExpense(draft.id, input) : await addChildExpense(childId, input);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setError(null);
      const savedMonth = draft.date.slice(0, 7);
      if (savedMonth !== monthKey) onMonthKey(savedMonth);
      setDraft({ ...blank(), date: draft.date, category: draft.category, custom: draft.custom });
      onChanged(draft.id ? "Expense updated" : "Expense added");
    });
  }

  function remove(id: string) {
    if (!confirm("Delete this expense?")) return;
    startTransition(async () => {
      const res = await deleteChildExpense(id);
      if ("error" in res) setError(res.error);
      else onChanged("Expense deleted");
    });
  }

  return (
    <div className="space-y-6">
      <Section
        title={`Monthly expenses for ${childName}`}
        description="Every entry saves straight away. Pick a month to see where the money went."
        action={<MonthNavigator monthKey={monthKey} onChange={onMonthKey} />}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label={formatMonthLabel(monthKey)}
            value={formatINR(monthTotal)}
            note={`${plural(monthRows.length, "entry", "entries")}${monthTop ? ` · most on ${monthTop.category}` : ""}`}
          />
          <Stat
            label={`vs ${formatMonthLabel(prevKey)}`}
            value={change === null ? "—" : `${change >= 0 ? "▲" : "▼"} ${Math.abs(change).toFixed(0)}%`}
            note={prevTotal ? `${formatINR(prevTotal)} last month` : "No spending last month"}
            tone={change === null ? undefined : change > 0 ? "warn" : "good"}
          />
          <Stat label="Average per month" value={formatINR(avg)} note={`over ${plural(monthsWithData.length, "month", "months")} with spending`} />
          <Stat
            label="Spent so far (all time)"
            value={compactINR(allTotal)}
            note={highest ? `highest: ${formatMonthLabel(highest[0])} ${compactINR(highest[1])}` : undefined}
          />
        </div>

        <form id="baby-expense-form" className="mt-5 grid scroll-mt-24 gap-3 rounded-xl border border-line p-4 sm:grid-cols-2 lg:grid-cols-[10rem_1fr_10rem_1fr_auto]" onSubmit={submit}>
          <Field label="Date">
            <input className="field" type="date" value={draft.date} required onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          </Field>
          <Field label="Category">
            <select className="field" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
              {BABY_EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === OTHER_CATEGORY ? "Other (type your own)" : c}
                </option>
              ))}
            </select>
            {draft.category === OTHER_CATEGORY ? (
              <input
                className="field mt-2"
                aria-label="Custom category"
                placeholder="Type category, e.g. Photoshoot"
                maxLength={60}
                list="baby-custom-categories"
                value={draft.custom}
                onChange={(e) => setDraft({ ...draft, custom: e.target.value })}
              />
            ) : null}
            <datalist id="baby-custom-categories">
              {customUsed.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="Amount">
            <NumInput money value={draft.amount} onChange={(v) => setDraft({ ...draft, amount: v })} />
          </Field>
          <Field label="Note">
            <input className="field" value={draft.note} placeholder="Brand, shop, doctor…" onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </Field>
          <div className="flex items-start gap-2 pt-5">
            <button type="submit" className="btn-primary px-4 py-2 text-sm" disabled={pending}>
              {draft.id ? "Update" : "Add"}
            </button>
            {draft.id ? (
              <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => setDraft(blank())}>
                Cancel
              </button>
            ) : null}
          </div>
          {error ? (
            <p role="alert" className="text-sm text-coral sm:col-span-2 lg:col-span-5">
              {error}
            </p>
          ) : null}
        </form>
      </Section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title={`Where ${formatMonthLabel(monthKey)} went`} description="Share of the month by category. Hover a slice for details.">
          <DonutChart slices={donutSlices(monthRows, colors)} centerLabel="This month" />
        </Section>
        <Section title="Month on month" description="Last 12 months. Click a bar to open that month.">
          <MonthBars
            months={last12.map((k) => ({ key: k, label: shortMonth(k), amount: byMonth.get(k) ?? 0 }))}
            selected={monthKey}
            onSelect={onMonthKey}
          />
        </Section>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Top 5 categories (all time)" description={`${compactINR(allTotal)} spent across ${plural(totalsByCategory(expenses).length, "category", "categories")}.`}>
          <TopCategories items={overallTop} colors={colors} total={allTotal} />
        </Section>
        <Section title="Overall split" description="All spending since the first entry.">
          <DonutChart slices={donutSlices(expenses, colors)} centerLabel="All time" />
        </Section>
      </div>

      <Section title="Month-by-month table">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-ink-soft">
                <th className="py-2 font-medium">Month</th>
                <th className="py-2 text-right font-medium">Spent</th>
                <th className="py-2 text-right font-medium">Change</th>
                <th className="py-2 pl-4 font-medium">Biggest category</th>
              </tr>
            </thead>
            <tbody>
              {[...last12].reverse().map((k) => {
                const total = byMonth.get(k) ?? 0;
                const before = byMonth.get(monthRange(k, 2)[0]) ?? 0;
                const ch = before > 0 ? ((total - before) / before) * 100 : null;
                const top = totalsByCategory(expenses.filter((e) => e.monthKey === k))[0];
                return (
                  <tr
                    key={k}
                    className={`cursor-pointer border-b border-line/60 hover:bg-paper-deep/50 ${k === monthKey ? "bg-paper-deep/60 font-semibold" : ""}`}
                    onClick={() => onMonthKey(k)}
                  >
                    <td className="py-2 text-ink">{formatMonthLabel(k)}</td>
                    <td className="py-2 text-right font-mono text-ink">{total ? formatINR(total) : "—"}</td>
                    <td className={`py-2 text-right font-mono ${ch === null ? "text-ink-soft" : ch > 0 ? "text-warn" : "text-safe"}`}>
                      {ch === null ? "—" : `${ch >= 0 ? "▲" : "▼"} ${Math.abs(ch).toFixed(0)}%`}
                    </td>
                    <td className="py-2 pl-4 text-ink-soft">{top ? `${top.category} (${compactINR(top.amount)})` : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title={`Entries in ${formatMonthLabel(monthKey)}`}>
        {monthRows.length === 0 ? (
          <p className="text-sm text-ink-soft">No expenses this month yet.</p>
        ) : (
          <ul className="divide-y divide-line/70">
            {monthRows.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: colors.get(e.category) ?? OTHER_COLOR }} />
                  <div className="min-w-0">
                    <p className="text-sm text-ink">{e.category}</p>
                    <p className="text-xs text-ink-soft">
                      {formatEntryDate(e.date)}
                      {e.note ? ` · ${e.note}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono text-sm text-ink">{formatINR(e.amount)}</span>
                  <button
                    type="button"
                    className="text-sm text-mint hover:underline"
                    onClick={() => {
                      setDraft({
                        id: e.id,
                        date: e.date,
                        category: isPresetCategory(e.category) ? e.category : OTHER_CATEGORY,
                        custom: isPresetCategory(e.category) ? "" : e.category,
                        amount: e.amount,
                        note: e.note,
                      });
                      document.getElementById("baby-expense-form")?.scrollIntoView({ behavior: "smooth" });
                    }}
                  >
                    Edit
                  </button>
                  <button type="button" className="text-sm text-coral hover:underline" disabled={pending} onClick={() => remove(e.id)}>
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
