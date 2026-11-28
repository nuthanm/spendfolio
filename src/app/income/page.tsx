"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { AppShell } from "@/components/AppShell";
import {
  addIncomeSource,
  deleteIncomeOverride,
  deleteIncomeSource,
  listIncomeOverrides,
  listIncomeSources,
  upsertIncomeOverride,
  updateIncomeSource,
} from "@/lib/actions/income";
import { currentMonthKey, formatMonthLabel, formatShortDate } from "@/lib/dates";
import { formatINR } from "@/lib/finance";

type Source = Awaited<ReturnType<typeof listIncomeSources>>[number];
type Override = Awaited<ReturnType<typeof listIncomeOverrides>>[number];

type FormState = {
  name: string;
  amount: string;
  recurring: boolean;
  cadence: string;
  nextDate: string;
  monthKey: string;
};

const emptyForm = (): FormState => ({
  name: "",
  amount: "",
  recurring: true,
  cadence: "Monthly",
  nextDate: "",
  monthKey: currentMonthKey(),
});

function monthOptions() {
  const now = new Date();
  const options: { key: string; label: string }[] = [];
  for (let i = -24; i <= 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    options.push({ key, label: formatMonthLabel(key) });
  }
  return options.reverse();
}

function monthKeyFromValue(value: string | Date | null | undefined) {
  if (!value) return null;
  return currentMonthKey(new Date(value));
}

function sourceBelongsToMonth(
  source: { recurring: boolean; createdAt: string | Date; monthKey: string | null },
  monthKey: string,
  hasOverride: boolean,
) {
  if (source.recurring) {
    if (hasOverride) return true;
    const start = monthKeyFromValue(source.createdAt);
    if (!start) return true;
    return monthKey >= start;
  }
  return source.monthKey === monthKey;
}

function amountForMonth(
  source: { recurring: boolean; createdAt: string | Date; amount: number },
  monthKey: string,
  overrideAmount: number | undefined,
) {
  if (!source.recurring) return source.amount;
  const start = monthKeyFromValue(source.createdAt);
  if (overrideAmount === undefined && start && monthKey < start) return 0;
  return overrideAmount ?? source.amount;
}

export default function IncomePage() {
  const [sources, setSources] = useState<Source[]>([]);
  const [overrides, setOverrides] = useState<Override[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(currentMonthKey());
  const [monthDrafts, setMonthDrafts] = useState<Record<string, string>>({});
  const [monthError, setMonthError] = useState<string | null>(null);
  const months = useMemo(() => monthOptions(), []);
  const recurringSources = useMemo(
    () => sources.filter((source) => source.recurring),
    [sources],
  );
  const selectedMonthLabel = useMemo(() => formatMonthLabel(selectedMonthKey), [selectedMonthKey]);
  const selectedMonthOverrides = useMemo(
    () =>
      new Map(
        overrides
          .filter((override) => override.monthKey === selectedMonthKey)
          .map((override) => [override.sourceId, override]),
      ),
    [overrides, selectedMonthKey],
  );
  const visibleSources = useMemo(
    () =>
      sources.filter((source) =>
        sourceBelongsToMonth(source, selectedMonthKey, selectedMonthOverrides.has(source.id)),
      ),
    [sources, selectedMonthKey, selectedMonthOverrides],
  );
  const selectedMonthRecurringTotal = useMemo(() => {
    return recurringSources.reduce((sum, source) => {
      const override = selectedMonthOverrides.get(source.id);
      return sum + amountForMonth(source, selectedMonthKey, override?.amount);
    }, 0);
  }, [recurringSources, selectedMonthOverrides, selectedMonthKey]);
  const selectedMonthOneTimeTotal = useMemo(
    () =>
      sources
        .filter((source) => !source.recurring && source.monthKey === selectedMonthKey)
        .reduce((sum, source) => sum + source.amount, 0),
    [sources, selectedMonthKey],
  );
  const selectedMonthTotal = selectedMonthRecurringTotal + selectedMonthOneTimeTotal;

  function refresh() {
    startTransition(async () => {
      const [nextSources, nextOverrides] = await Promise.all([
        listIncomeSources(),
        listIncomeOverrides(),
      ]);
      setSources(nextSources);
      setOverrides(nextOverrides);
    });
  }

  useEffect(() => {
    refresh();
  }, []);

  function startEdit(source: Source) {
    setEditingId(source.id);
    setForm({
      name: source.name,
      amount: String(source.amount),
      recurring: source.recurring,
      cadence: source.recurring ? source.cadence : "Monthly",
      nextDate: source.nextDate || "",
      monthKey: source.monthKey || currentMonthKey(),
    });
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm());
    setError(null);
  }

  function monthDraftKey(sourceId: string) {
    return `${sourceId}|${selectedMonthKey}`;
  }

  function getMonthValueForSource(source: Source) {
    const draft = monthDrafts[monthDraftKey(source.id)];
    if (draft !== undefined) return draft;

    const override = selectedMonthOverrides.get(source.id);
    if (override) return String(override.amount);

    const sourceStartMonth = monthKeyFromValue(source.createdAt);
    if (sourceStartMonth && selectedMonthKey < sourceStartMonth) return "0";

    return String(source.amount);
  }

  function commitMonthValue(source: Source) {
    const rawAmount = getMonthValueForSource(source).trim();
    if (!rawAmount) {
      setMonthError("Enter an amount for the selected month.");
      return;
    }

    const amount = Number(rawAmount);
    if (!(amount >= 0)) {
      setMonthError("Amount must be zero or more.");
      return;
    }

    const fd = new FormData();
    fd.set("sourceId", source.id);
    fd.set("monthKey", selectedMonthKey);
    fd.set("amount", String(amount));

    startTransition(async () => {
      const res = await upsertIncomeOverride(fd);
      if (res?.error) {
        setMonthError(res.error);
        return;
      }
      setMonthError(null);
      refresh();
    });
  }

  function removeMonthValue(source: Source) {
    const override = selectedMonthOverrides.get(source.id);
    if (!override) return;

    startTransition(async () => {
      await deleteIncomeOverride(override.id);
      setMonthError(null);
      refresh();
    });
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("name", form.name);
    fd.set("amount", form.amount);
    fd.set("recurring", form.recurring ? "true" : "false");
    fd.set("cadence", form.cadence);
    fd.set("nextDate", form.nextDate);
    fd.set("monthKey", form.monthKey);

    startTransition(async () => {
      const res = editingId
        ? await updateIncomeSource(editingId, fd)
        : await addIncomeSource(fd);
      if (res?.error) {
        setError(res.error);
        return;
      }
      setError(null);
      cancelEdit();
      refresh();
    });
  }

  return (
    <AppShell
      title="Income"
      subtitle="Recurring sources count every month. One-time income is tied to a specific month."
    >
      <div className="mb-6 rounded-2xl border border-line bg-white/70 p-5 anim-rise">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-ink-soft">
              Month view
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-mint number-tick">
              {formatINR(selectedMonthTotal)}
            </p>
            <p className="mt-2 text-sm text-ink-soft">
              {selectedMonthLabel} · Recurring {formatINR(selectedMonthRecurringTotal)} · One-time {formatINR(selectedMonthOneTimeTotal)}
            </p>
          </div>
          <label className="block w-full min-w-0 sm:w-52">
            <span className="mb-1.5 block text-sm font-medium text-ink">
              Month
            </span>
            <select
              className="field"
              value={selectedMonthKey}
              onChange={(e) => setSelectedMonthKey(e.target.value)}
            >
              {months.map((month) => (
                <option key={month.key} value={month.key}>
                  {month.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {selectedMonthTotal === 0 ? (
          <p className="notice-warn mt-3">
            This month has no income recorded yet, so the total is 0 until you add or override a value.
          </p>
        ) : null}
        {monthError ? <p role="alert" className="notice-error mt-3">{monthError}</p> : null}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="anim-rise-delay-2">
          <h2 className="mb-3 text-lg font-bold text-ink">Sources for {selectedMonthLabel}</h2>
          <ul className="space-y-2">
          {visibleSources.map((s) => (
            <li key={s.id} className="rounded-xl border border-line bg-white/70 px-4 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{s.name}</p>
                  <p className="mt-1 text-xs text-ink-soft">
                    {s.recurring ? (
                      <>
                        Recurring · {s.cadence}
                        {s.nextDate ? ` · next ${formatShortDate(s.nextDate)}` : ""}
                      </>
                    ) : (
                      <>
                        One-time ·{" "}
                        {s.monthKey ? formatMonthLabel(s.monthKey) : "no month"}
                      </>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <p className="mr-2 font-mono text-lg font-semibold text-ink">
                    {formatINR(amountForMonth(s, selectedMonthKey, selectedMonthOverrides.get(s.id)?.amount))}
                  </p>
                  <button
                    type="button"
                    aria-label={`Edit ${s.name}`}
                    className="min-h-9 rounded-lg px-2 text-xs font-medium text-mint hover:bg-mint/10"
                    onClick={() => startEdit(s)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${s.name}`}
                    className="min-h-9 rounded-lg px-2 text-xs font-medium text-coral hover:bg-coral/10"
                    onClick={() => {
                      if (!window.confirm(`Remove ${s.name}? Its amounts for every month go too. This can't be undone.`)) return;
                      startTransition(async () => {
                        await deleteIncomeSource(s.id);
                        if (editingId === s.id) cancelEdit();
                        refresh();
                      });
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>

              {s.recurring ? (
                <details className="group mt-3 border-t border-line pt-3">
                  <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-3 text-sm text-ink-soft hover:text-ink [&::-webkit-details-marker]:hidden">
                    <span className="flex items-center gap-2">
                      <span aria-hidden className="inline-block transition-transform group-open:rotate-90">›</span>
                      Change amount for {selectedMonthLabel}
                    </span>
                    {selectedMonthOverrides.get(s.id) ? (
                      <span className="status-tight rounded-full px-2 py-0.5 text-xs font-semibold">Custom amount</span>
                    ) : null}
                  </summary>
                  <p className="mt-2 text-sm text-ink-soft">
                    {selectedMonthOverrides.get(s.id)
                      ? "This month uses a custom amount. Other months are unchanged."
                      : monthKeyFromValue(s.createdAt) && selectedMonthKey < monthKeyFromValue(s.createdAt)!
                        ? "This month is before the source started. Save an amount to backfill it."
                        : "Only this month changes. Other months keep the usual amount."}
                  </p>
                  <div className="mt-3 flex flex-wrap items-end gap-3">
                    <label className="block w-full min-w-0 flex-1 sm:min-w-52">
                      <span className="mb-1.5 block text-sm font-medium text-ink">
                        Amount for {selectedMonthLabel} (₹)
                      </span>
                      <input
                        className="field"
                        type="number"
                        step="any"
                        inputMode="decimal"
                        value={getMonthValueForSource(s)}
                        onChange={(e) => {
                          const key = monthDraftKey(s.id);
                          setMonthDrafts((state) => ({ ...state, [key]: e.target.value }));
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      disabled={pending}
                      className="btn-secondary min-h-11 px-4 py-2 text-sm font-medium disabled:opacity-60"
                      onClick={() => commitMonthValue(s)}
                    >
                      Save
                    </button>

                    {selectedMonthOverrides.get(s.id) ? (
                      <button
                        type="button"
                        className="min-h-11 rounded-xl px-3 text-sm font-medium text-coral hover:bg-coral/10"
                        onClick={() => removeMonthValue(s)}
                      >
                        Use usual amount
                      </button>
                    ) : null}
                  </div>
                </details>
              ) : null}
            </li>
          ))}
          {visibleSources.length === 0 ? (
            <li className="text-sm text-ink-soft">
              {sources.length === 0
                ? "No income sources yet."
                : `No income sources for ${selectedMonthLabel}.`}
            </li>
          ) : null}
          </ul>
        </div>

        <form
          className="rounded-2xl border border-line bg-white/70 p-5 anim-rise-delay-3 lg:sticky lg:top-6 lg:self-start"
          onSubmit={onSubmit}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-ink">
              {editingId ? "Edit income source" : "Add income source"}
            </h2>
            {editingId ? (
              <button
                type="button"
                className="btn-secondary min-h-9 px-3 py-1 text-xs"
                onClick={cancelEdit}
              >
                Cancel
              </button>
            ) : null}
          </div>

          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink">
                Name
              </span>
              <input
                className="field"
                required
                placeholder="e.g. Consulting retainer"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink">
                Amount (₹)
              </span>
              <input
                className="field"
                type="number"
                step="any"
                required
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              />
            </label>

            <fieldset>
              <legend className="mb-2 text-sm font-medium text-ink">
                Type
              </legend>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={`border px-3 py-2 text-sm ${
                    form.recurring
                      ? "border-mint bg-mint/10 text-mint"
                      : "border-line text-ink-soft"
                  }`}
                  onClick={() => setForm((f) => ({ ...f, recurring: true }))}
                >
                  Recurring (every month)
                </button>
                <button
                  type="button"
                  className={`border px-3 py-2 text-sm ${
                    !form.recurring
                      ? "border-mint bg-mint/10 text-mint"
                      : "border-line text-ink-soft"
                  }`}
                  onClick={() => setForm((f) => ({ ...f, recurring: false }))}
                >
                  One-time
                </button>
              </div>
            </fieldset>

            {form.recurring ? (
              <>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-ink">
                    Cadence
                  </span>
                  <select
                    className="field"
                    value={form.cadence}
                    onChange={(e) => setForm((f) => ({ ...f, cadence: e.target.value }))}
                  >
                    <option>Monthly</option>
                    <option>Weekly</option>
                    <option>Variable</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-ink">
                    Next date
                  </span>
                  <input
                    className="field"
                    type="date"
                    value={form.nextDate}
                    onChange={(e) => setForm((f) => ({ ...f, nextDate: e.target.value }))}
                  />
                </label>
              </>
            ) : (
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink">
                  Month
                </span>
                <select
                  className="field"
                  required
                  value={form.monthKey}
                  onChange={(e) => setForm((f) => ({ ...f, monthKey: e.target.value }))}
                >
                  {months.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {error ? <p role="alert" className="text-sm text-coral">{error}</p> : null}
            <button
              type="submit"
              disabled={pending}
              className="btn-primary w-full py-3 text-sm font-medium disabled:opacity-60"
            >
              {editingId ? "Save changes" : "Add source"}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
