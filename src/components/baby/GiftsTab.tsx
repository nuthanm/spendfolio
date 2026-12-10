"use client";

import { useMemo, useState, useTransition } from "react";
import {
  CASH_KIND,
  GIFT_EVENTS,
  GIFT_KINDS,
  GIFT_RELATIONS,
  METAL_KINDS,
  OTHER_EVENT,
  OTHER_KIND,
  eventColorMap,
  giftTotals,
  isCash,
  isPresetEvent,
  isPresetKind,
  summariseByEvent,
  topGivers,
  type ChildGiftRow,
} from "@/lib/baby-gifts";
import { OTHER_COLOR, compactINR } from "@/lib/baby";
import { addChildGift, deleteChildGift, updateChildGift } from "@/lib/actions/baby-gifts";
import { todayIsoDate } from "@/lib/dates";
import { formatINR } from "@/lib/finance";
import { formatEntryDate } from "@/components/house/fields";
import { Field, NumInput, Section, Stat } from "@/components/baby/ui";
import { DonutChart, type DonutSlice } from "@/components/baby/expense-charts";

type Draft = {
  id: string | null;
  date: string;
  event: string;
  customEvent: string;
  kind: string;
  customKind: string;
  giver: string;
  relation: string;
  amount: number | null;
  item: string;
  weightGrams: number | null;
  note: string;
};

const blank = (keep?: Partial<Draft>): Draft => ({
  id: null,
  date: todayIsoDate(),
  event: GIFT_EVENTS[0],
  customEvent: "",
  kind: CASH_KIND,
  customKind: "",
  giver: "",
  relation: "",
  amount: null,
  item: "",
  weightGrams: null,
  note: "",
  ...keep,
});

function grams(g: number) {
  return `${Number(g.toFixed(3))} g`;
}

/** One line describing what was given. */
export function giftLabel(g: ChildGiftRow) {
  if (isCash(g)) return "Cash";
  const weight = g.weightGrams ? ` · ${grams(g.weightGrams)}` : "";
  return `${g.item || g.kind}${g.item && g.item.toLowerCase() !== g.kind.toLowerCase() ? ` (${g.kind})` : ""}${weight}`;
}

export function GiftsTab({
  childId,
  childName,
  gifts,
  investedByEvent,
  onChanged,
  onOpenInvestments,
}: {
  childId: string;
  childName: string;
  gifts: ChildGiftRow[];
  /** Cash put to work from each event (principal still invested). */
  investedByEvent: Map<string, number>;
  onChanged: (message: string) => void;
  onOpenInvestments: (event?: string) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(() => blank());
  const [eventFilter, setEventFilter] = useState<string>("");
  const [kindFilter, setKindFilter] = useState<string>("");
  const [query, setQuery] = useState("");

  const totals = giftTotals(gifts);
  const events = useMemo(() => summariseByEvent(gifts), [gifts]);
  const colors = eventColorMap(events);
  const invested = [...investedByEvent.values()].reduce((t, v) => t + v, 0);
  const idle = Math.max(0, totals.cash - invested);
  const givers = topGivers(gifts, 5);

  const customEvents = [...new Set(gifts.map((g) => g.event).filter((e) => !isPresetEvent(e)))].sort();
  const customKinds = [...new Set(gifts.map((g) => g.kind).filter((k) => !isPresetKind(k)))].sort();
  const knownGivers = [...new Set(gifts.map((g) => g.giver).filter(Boolean))].sort();
  const kindsUsed = [...new Set(gifts.map((g) => g.kind))].sort();

  const q = query.trim().toLowerCase();
  const rows = gifts.filter(
    (g) =>
      (!eventFilter || g.event === eventFilter) &&
      (!kindFilter || g.kind === kindFilter) &&
      (!q || [g.giver, g.relation, g.item, g.note, g.kind].some((s) => s.toLowerCase().includes(q))),
  );
  const rowTotals = giftTotals(rows);
  const selected = events.find((e) => e.event === eventFilter);

  const effectiveKind = draft.kind === OTHER_KIND ? draft.customKind.trim() : draft.kind;
  const cashDraft = draft.kind === CASH_KIND;
  const metalDraft = METAL_KINDS.includes(draft.kind);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const event = draft.event === OTHER_EVENT ? draft.customEvent.trim() : draft.event;
    if (!event) return setError("Type the name of the event.");
    if (!effectiveKind) return setError("Type what kind of gift it was.");
    if (cashDraft && (!draft.amount || draft.amount <= 0)) return setError("Enter the cash amount.");
    if (!cashDraft && !draft.item.trim()) return setError("Say what the gift was, e.g. Gold chain.");
    const input = {
      date: draft.date,
      event,
      kind: effectiveKind,
      giver: draft.giver,
      relation: draft.relation,
      amount: draft.amount ?? 0,
      item: cashDraft ? "" : draft.item,
      weightGrams: metalDraft ? draft.weightGrams : null,
      note: draft.note,
    };
    startTransition(async () => {
      const res = draft.id ? await updateChildGift(draft.id, input) : await addChildGift(childId, input);
      if ("error" in res) return setError(res.error);
      setError(null);
      // Keep the date and event: gifts usually arrive in batches at one function.
      setDraft(blank({ date: draft.date, event: draft.event, customEvent: draft.customEvent }));
      onChanged(draft.id ? "Gift updated" : "Gift added");
    });
  }

  function edit(g: ChildGiftRow) {
    setDraft({
      id: g.id,
      date: g.date,
      event: isPresetEvent(g.event) ? g.event : OTHER_EVENT,
      customEvent: isPresetEvent(g.event) ? "" : g.event,
      kind: isPresetKind(g.kind) ? g.kind : OTHER_KIND,
      customKind: isPresetKind(g.kind) ? "" : g.kind,
      giver: g.giver,
      relation: g.relation,
      amount: g.amount || null,
      item: g.item,
      weightGrams: g.weightGrams,
      note: g.note,
    });
    setError(null);
    document.getElementById("baby-gift-form")?.scrollIntoView({ behavior: "smooth" });
  }

  function remove(id: string) {
    if (!confirm("Delete this gift?")) return;
    startTransition(async () => {
      const res = await deleteChildGift(id);
      if ("error" in res) setError(res.error);
      else onChanged("Gift deleted");
    });
  }

  const cashSlices: DonutSlice[] = events
    .filter((e) => e.cash > 0)
    .map((e) => ({ key: e.event, label: e.event, amount: e.cash, color: colors.get(e.event) ?? OTHER_COLOR }));

  return (
    <div className="space-y-6">
      <Section
        title={`Gifts received by ${childName}`}
        description="Cash and things given to the baby, from every function and visit. Each entry saves straight away."
        action={
          <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => onOpenInvestments()}>
            Where the money is invested
          </button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Total received"
            value={compactINR(totals.cash + totals.itemValue)}
            note={`${totals.gifts} gift${totals.gifts === 1 ? "" : "s"} from ${totals.givers} ${totals.givers === 1 ? "person" : "people"}`}
            tone={totals.cash + totals.itemValue > 0 ? "good" : undefined}
          />
          <Stat label="Cash" value={formatINR(totals.cash)} note={`${events.filter((e) => e.cash > 0).length} events`} />
          <Stat
            label="Things (estimated value)"
            value={compactINR(totals.itemValue)}
            note={
              [
                `${totals.items} item${totals.items === 1 ? "" : "s"}`,
                totals.goldGrams ? `gold ${grams(totals.goldGrams)}` : "",
                totals.silverGrams ? `silver ${grams(totals.silverGrams)}` : "",
                totals.unvalued ? `${totals.unvalued} not valued` : "",
              ]
                .filter(Boolean)
                .join(" · ")
            }
          />
          <Stat
            label="Cash not yet invested"
            value={formatINR(idle)}
            tone={totals.cash > 0 ? (idle > 0 ? "warn" : "good") : undefined}
            note={totals.cash > 0 ? `${Math.min(100, (invested / totals.cash) * 100).toFixed(0)}% of the cash is invested` : "No cash yet"}
          />
        </div>

        <form
          id="baby-gift-form"
          className="mt-5 grid scroll-mt-24 gap-3 rounded-xl border border-line p-4 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={submit}
        >
          <p className="text-sm font-semibold text-ink sm:col-span-2 lg:col-span-4">{draft.id ? "Edit gift" : "Add a gift"}</p>
          <Field label="Received on">
            <input className="field" type="date" value={draft.date} required onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          </Field>
          <Field label="Event / occasion">
            <select className="field" value={draft.event} onChange={(e) => setDraft({ ...draft, event: e.target.value })}>
              {GIFT_EVENTS.map((ev) => (
                <option key={ev} value={ev}>
                  {ev === OTHER_EVENT ? "Other (type your own)" : ev}
                </option>
              ))}
            </select>
            {draft.event === OTHER_EVENT ? (
              <input
                className="field mt-2"
                aria-label="Custom event"
                placeholder="e.g. Seemantham, Housewarming"
                maxLength={60}
                list="baby-gift-events"
                value={draft.customEvent}
                onChange={(e) => setDraft({ ...draft, customEvent: e.target.value })}
              />
            ) : null}
          </Field>
          <Field label="Who gave it">
            <input
              className="field"
              value={draft.giver}
              list="baby-gift-givers"
              maxLength={80}
              placeholder="Name"
              onChange={(e) => setDraft({ ...draft, giver: e.target.value })}
            />
          </Field>
          <Field label="Relation (optional)">
            <input
              className="field"
              value={draft.relation}
              list="baby-gift-relations"
              maxLength={60}
              placeholder="Grandparents, friend…"
              onChange={(e) => setDraft({ ...draft, relation: e.target.value })}
            />
          </Field>

          <Field label="Type of gift">
            <select className="field" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })}>
              {GIFT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k === OTHER_KIND ? "Other (type your own)" : k}
                </option>
              ))}
            </select>
            {draft.kind === OTHER_KIND ? (
              <input
                className="field mt-2"
                aria-label="Custom gift type"
                placeholder="e.g. Silver plate, Cradle"
                maxLength={60}
                list="baby-gift-kinds"
                value={draft.customKind}
                onChange={(e) => setDraft({ ...draft, customKind: e.target.value })}
              />
            ) : null}
          </Field>

          {cashDraft ? (
            <Field label="Cash amount">
              <NumInput money value={draft.amount} onChange={(v) => setDraft({ ...draft, amount: v })} />
            </Field>
          ) : (
            <>
              <Field label="What was it">
                <input
                  className="field"
                  value={draft.item}
                  maxLength={120}
                  placeholder={metalDraft ? `${draft.kind} chain, bangles…` : "Describe the gift"}
                  onChange={(e) => setDraft({ ...draft, item: e.target.value })}
                />
              </Field>
              {metalDraft ? (
                <Field label="Weight">
                  <NumInput value={draft.weightGrams} suffix="g" onChange={(v) => setDraft({ ...draft, weightGrams: v })} />
                </Field>
              ) : null}
              <Field label="Estimated value (optional)" hint="Counts in totals, never as cash to invest">
                <NumInput money value={draft.amount} onChange={(v) => setDraft({ ...draft, amount: v })} />
              </Field>
            </>
          )}

          <Field label="Notes (optional)">
            <input className="field" value={draft.note} maxLength={300} placeholder="Return gift given, cheque no…" onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </Field>

          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
            <button type="submit" className="btn-primary px-4 py-2 text-sm" disabled={pending}>
              {draft.id ? "Update gift" : "Add gift"}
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
          <datalist id="baby-gift-events">
            {customEvents.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <datalist id="baby-gift-kinds">
            {customKinds.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <datalist id="baby-gift-givers">
            {knownGivers.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <datalist id="baby-gift-relations">
            {GIFT_RELATIONS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </form>
      </Section>

      <Section
        title="Event wise"
        description="How much came in at each function. Click an event to see who gave what."
      >
        {events.length === 0 ? (
          <p className="text-sm text-ink-soft">No gifts recorded yet. Add the first one above.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {events.map((ev) => {
              const active = eventFilter === ev.event;
              const inv = investedByEvent.get(ev.event) ?? 0;
              return (
                <button
                  key={ev.event}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setEventFilter(active ? "" : ev.event)}
                  className={`rounded-xl border p-4 text-left transition-colors hover:bg-paper-deep/50 ${
                    active ? "border-mint bg-paper-deep/60 ring-1 ring-mint" : "border-line"
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: colors.get(ev.event) ?? OTHER_COLOR }} />
                    <span className="truncate">{ev.event}</span>
                  </span>
                  <span className="mt-2 block font-mono text-xl font-semibold text-ink">{compactINR(ev.cash + ev.itemValue)}</span>
                  <span className="mt-1 block text-xs text-ink-soft">
                    Cash {formatINR(ev.cash)}
                    {ev.items ? ` · ${ev.items} item${ev.items === 1 ? "" : "s"}${ev.itemValue ? ` (${compactINR(ev.itemValue)})` : ""}` : ""}
                    {ev.goldGrams ? ` · gold ${grams(ev.goldGrams)}` : ""}
                  </span>
                  <span className="mt-1 block text-xs text-ink-soft">
                    {ev.givers} {ev.givers === 1 ? "person" : "people"} · {formatEntryDate(ev.firstDate)}
                  </span>
                  {ev.cash > 0 ? (
                    <span className="mt-2 block">
                      <span className="block h-1.5 w-full rounded-full bg-paper-deep">
                        <span
                          className="block h-full rounded-full bg-mint-bright"
                          style={{ width: `${Math.min(100, (inv / ev.cash) * 100)}%` }}
                        />
                      </span>
                      <span className="mt-1 block text-[11px] text-ink-soft">
                        {inv >= ev.cash ? "All cash invested" : `${compactINR(Math.max(0, ev.cash - inv))} cash not invested`}
                      </span>
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </Section>

      <Section
        title={selected ? `Who gave what — ${selected.event}` : "Who gave what"}
        description={
          selected
            ? `${formatINR(selected.cash)} cash and ${selected.items} item${selected.items === 1 ? "" : "s"} from ${selected.givers} ${selected.givers === 1 ? "person" : "people"}.`
            : "Every gift. Pick an event above or filter below."
        }
        action={
          selected && selected.cash > (investedByEvent.get(selected.event) ?? 0) ? (
            <button type="button" className="btn-primary px-3 py-2 text-sm" onClick={() => onOpenInvestments(selected.event)}>
              Invest this cash
            </button>
          ) : null
        }
      >
        <div className="mb-3 flex flex-wrap gap-2">
          <select className="field max-w-56" aria-label="Filter by event" value={eventFilter} onChange={(e) => setEventFilter(e.target.value)}>
            <option value="">All events</option>
            {events.map((ev) => (
              <option key={ev.event} value={ev.event}>
                {ev.event}
              </option>
            ))}
          </select>
          <select className="field max-w-48" aria-label="Filter by type" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
            <option value="">All types</option>
            {kindsUsed.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <input className="field max-w-64" type="search" aria-label="Search gifts" placeholder="Search name, item, note…" value={query} onChange={(e) => setQuery(e.target.value)} />
          {eventFilter || kindFilter || query ? (
            <button
              type="button"
              className="px-2 text-sm text-mint hover:underline"
              onClick={() => {
                setEventFilter("");
                setKindFilter("");
                setQuery("");
              }}
            >
              Clear filters
            </button>
          ) : null}
        </div>
        {rows.length === 0 ? (
          <p className="text-sm text-ink-soft">No gifts match.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-soft">
                  <th className="py-2 pr-3 font-medium">Date</th>
                  {eventFilter ? null : <th className="py-2 pr-3 font-medium">Event</th>}
                  <th className="py-2 pr-3 font-medium">Who gave</th>
                  <th className="py-2 pr-3 font-medium">Gift</th>
                  <th className="py-2 pr-3 text-right font-medium">Cash / value</th>
                  <th className="py-2 pr-3 font-medium">Notes</th>
                  <th className="py-2 font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((g) => (
                  <tr key={g.id} className="border-b border-line/60 align-top">
                    <td className="whitespace-nowrap py-2 pr-3 text-ink-soft">{formatEntryDate(g.date)}</td>
                    {eventFilter ? null : (
                      <td className="py-2 pr-3 text-ink">
                        <span className="flex items-center gap-2">
                          <span aria-hidden className="h-2 w-2 shrink-0 rounded-sm" style={{ background: colors.get(g.event) ?? OTHER_COLOR }} />
                          {g.event}
                        </span>
                      </td>
                    )}
                    <td className="py-2 pr-3">
                      <span className="text-ink">{g.giver || "—"}</span>
                      {g.relation ? <span className="block text-xs text-ink-soft">{g.relation}</span> : null}
                    </td>
                    <td className="py-2 pr-3 text-ink">{giftLabel(g)}</td>
                    <td className="py-2 pr-3 text-right font-mono">
                      {isCash(g) ? (
                        <span className="text-ink">{formatINR(g.amount)}</span>
                      ) : g.amount > 0 ? (
                        <span className="text-ink-soft" title="Estimated value">
                          ~{formatINR(g.amount)}
                        </span>
                      ) : (
                        <span className="text-ink-soft">—</span>
                      )}
                    </td>
                    <td className="max-w-56 py-2 pr-3 text-ink-soft">{g.note || ""}</td>
                    <td className="whitespace-nowrap py-2 text-right">
                      <button type="button" className="mr-3 text-sm text-mint hover:underline" onClick={() => edit(g)}>
                        Edit
                      </button>
                      <button type="button" className="text-sm text-coral hover:underline" disabled={pending} onClick={() => remove(g.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="text-sm font-semibold text-ink">
                  <td className="py-2 pr-3" colSpan={eventFilter ? 3 : 4}>
                    {rows.length} gift{rows.length === 1 ? "" : "s"}
                  </td>
                  <td className="py-2 pr-3 text-right font-mono">
                    {formatINR(rowTotals.cash)}
                    {rowTotals.itemValue ? <span className="block text-xs font-normal text-ink-soft">+ ~{formatINR(rowTotals.itemValue)} in things</span> : null}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Cash by event" description="Share of the cash each function brought in.">
          {cashSlices.length ? <DonutChart slices={cashSlices} centerLabel="All cash" /> : <p className="text-sm text-ink-soft">No cash gifts yet.</p>}
        </Section>
        <Section title="Top givers" description="Cash plus the estimated value of things.">
          {givers.length === 0 ? (
            <p className="text-sm text-ink-soft">Add who gave each gift to see this.</p>
          ) : (
            <ol className="space-y-2.5">
              {givers.map((p, i) => (
                <li key={p.giver} className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="w-4 text-xs text-ink-soft">{i + 1}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-ink">{p.giver}</span>
                      <span className="block text-xs text-ink-soft">
                        {p.relation ? `${p.relation} · ` : ""}
                        {p.gifts} gift{p.gifts === 1 ? "" : "s"}
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-ink">{p.total ? formatINR(p.total) : "—"}</span>
                </li>
              ))}
            </ol>
          )}
        </Section>
      </div>
    </div>
  );
}
