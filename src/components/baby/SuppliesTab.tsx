"use client";

import { useState, useTransition } from "react";
import { addDays, monthRange } from "@/lib/baby";
import {
  SUPPLY_SUGGESTIONS,
  daysBetween,
  estimateSupply,
  monthSpend,
  purchaseEnd,
  stillToBuy,
  type SupplyEstimate,
  type SupplyPurchase,
  type SupplyRow,
} from "@/lib/baby-supplies";
import {
  addChildSupply,
  addSupplyPurchase,
  deleteChildSupply,
  deleteSupplyPurchase,
  updateChildSupply,
  updateSupplyPurchase,
} from "@/lib/actions/baby-supplies";
import { defaultDateForMonth, formatMonthLabel, formatMonthShortLabel, todayIsoDate } from "@/lib/dates";
import { formatINR } from "@/lib/finance";
import { Badge } from "@/components/ui";
import { MonthNavigator, formatEntryDate } from "@/components/house/fields";
import { Field, NumInput, Section, Stat } from "@/components/baby/ui";
import { MonthBars } from "@/components/baby/expense-charts";

type ItemDraft = { id: string | null; name: string; plannedPrice: number | null; plannedDays: number | null; active: boolean };
type PurchaseDraft = { id: string | null; supplyId: string; date: string; price: number | null; endDate: string; note: string };

const blankItem = (): ItemDraft => ({ id: null, name: "", plannedPrice: null, plannedDays: null, active: true });

const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;
const times = (n: number) => `${Number(n.toFixed(1))}×`;

function scrollToForm(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

function DueBadge({ item, est, today }: { item: SupplyRow; est: SupplyEstimate; today: string }) {
  if (!item.active) return <Badge tone="neutral">Stopped</Badge>;
  if (!est.nextDue) return <Badge tone="neutral">Not bought yet</Badge>;
  const left = daysBetween(today, est.nextDue);
  if (left < 0) return <Badge tone="debt">{`Ran out ${days(-left)} ago`}</Badge>;
  if (left === 0) return <Badge tone="debt">Runs out today</Badge>;
  return <Badge tone={left <= 5 ? "tight" : "safe"}>{`${days(left)} left`}</Badge>;
}

const BASIS_NOTE: Record<SupplyEstimate["basis"], string> = {
  history: "from your purchases",
  planned: "from the days you entered",
  assumed: "assuming once a month",
  none: "add a price to estimate",
};

export function SuppliesTab({
  childId,
  childName,
  supplies,
  monthKey,
  onMonthKey,
  onChanged,
}: {
  childId: string;
  childName: string;
  supplies: SupplyRow[];
  monthKey: string;
  onMonthKey: (key: string) => void;
  onChanged: (message: string) => void;
}) {
  const today = todayIsoDate();
  const thisMonth = today.slice(0, 7);
  const [pending, startTransition] = useTransition();
  const [itemError, setItemError] = useState<string | null>(null);
  const [buyError, setBuyError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [itemDraft, setItemDraft] = useState<ItemDraft>(blankItem);
  const blankBuy = (supplyId = ""): PurchaseDraft => {
    const date = defaultDateForMonth(monthKey);
    return { id: null, supplyId, date: date > today ? today : date, price: null, endDate: "", note: "" };
  };
  const [buy, setBuy] = useState<PurchaseDraft>(() => blankBuy());
  const [historyItem, setHistoryItem] = useState("");

  const rows = supplies.map((item) => {
    const est = estimateSupply(item);
    return { item, est, month: monthSpend(item, monthKey), still: stillToBuy(item, est, today) };
  });
  const active = rows.filter((r) => r.item.active);
  const monthTotal = rows.reduce((t, r) => t + r.month.amount, 0);
  const monthTimes = rows.reduce((t, r) => t + r.month.times, 0);
  const perMonth = active.reduce((t, r) => t + r.est.monthly, 0);
  const stillAmount = active.reduce((t, r) => t + r.still.amount, 0);
  const stillItems = active.filter((r) => r.still.times > 0);
  const spentThisMonth = supplies.reduce((t, s) => t + monthSpend(s, thisMonth).amount, 0);
  const unpriced = active.filter((r) => r.est.basis === "none").length;

  const months = monthRange(monthKey, 12).map((key) => ({
    key,
    label: formatMonthShortLabel(key),
    amount: supplies.reduce((t, s) => t + monthSpend(s, key).amount, 0),
  }));

  const unused = SUPPLY_SUGGESTIONS.filter((n) => !supplies.some((s) => s.name.toLowerCase() === n.toLowerCase()));

  const buyRow = rows.find((r) => r.item.id === buy.supplyId);
  // Offer a finish date based on how long this item has lasted before.
  const suggestedDays = buyRow && (buyRow.est.basis === "history" || buyRow.item.plannedDays) ? Math.max(1, Math.round(buyRow.est.cycleDays)) : null;
  const suggestedEnd = suggestedDays && buy.date ? addDays(buy.date, suggestedDays) : null;

  const history = supplies
    .flatMap((item) => item.purchases.map((purchase, index) => ({ item, purchase, end: purchaseEnd(item.purchases, index) })))
    .filter((h) => (historyItem ? h.item.id === historyItem : h.purchase.date.startsWith(monthKey)))
    .sort((a, b) => b.purchase.date.localeCompare(a.purchase.date));
  const historyTotal = history.reduce((t, h) => t + h.purchase.price, 0);

  function submitItem(e: React.FormEvent) {
    e.preventDefault();
    const { id, ...input } = itemDraft;
    startTransition(async () => {
      const res = id ? await updateChildSupply(id, input) : await addChildSupply(childId, input);
      if ("error" in res) return setItemError(res.error);
      setItemError(null);
      setItemDraft(blankItem());
      onChanged(id ? "Item updated" : "Item added");
    });
  }

  function submitBuy(e: React.FormEvent) {
    e.preventDefault();
    if (!buy.supplyId) return setBuyError("Pick the item you bought.");
    if (!buy.price) return setBuyError("Enter the price you paid.");
    if (buy.endDate && buy.endDate < buy.date) return setBuyError("The finish date can't be before the day you bought it.");
    const input = { date: buy.date, price: buy.price, endDate: buy.endDate, note: buy.note };
    startTransition(async () => {
      const res = buy.id ? await updateSupplyPurchase(buy.id, buy.supplyId, input) : await addSupplyPurchase(buy.supplyId, input);
      if ("error" in res) return setBuyError(res.error);
      setBuyError(null);
      const savedMonth = buy.date.slice(0, 7);
      if (savedMonth !== monthKey) onMonthKey(savedMonth);
      setBuy(buy.id ? blankBuy() : { ...blankBuy(), date: buy.date });
      onChanged(buy.id ? "Purchase updated" : "Purchase added");
    });
  }

  function startBuy(item: SupplyRow) {
    setBuy(blankBuy(item.id));
    setBuyError(null);
    scrollToForm("baby-supply-buy");
  }

  function editBuy(item: SupplyRow, p: SupplyPurchase) {
    setBuy({ id: p.id, supplyId: item.id, date: p.date, price: p.price, endDate: p.endDate, note: p.note });
    setBuyError(null);
    scrollToForm("baby-supply-buy");
  }

  function editItem(item: SupplyRow) {
    setItemDraft({ id: item.id, name: item.name, plannedPrice: item.plannedPrice, plannedDays: item.plannedDays, active: item.active });
    setItemError(null);
    scrollToForm("baby-supply-item");
  }

  function removeBuy(id: string) {
    if (!confirm("Delete this purchase?")) return;
    startTransition(async () => {
      const res = await deleteSupplyPurchase(id);
      if ("error" in res) return setListError(res.error);
      setListError(null);
      if (buy.id === id) setBuy(blankBuy());
      onChanged("Purchase deleted");
    });
  }

  function removeItem(item: SupplyRow) {
    const n = item.purchases.length;
    const extra = n ? ` and its ${n} purchase${n === 1 ? "" : "s"}? To keep the history, edit it and untick "Still buying" instead.` : "?";
    if (!confirm(`Delete ${item.name}${extra}`)) return;
    startTransition(async () => {
      const res = await deleteChildSupply(item.id);
      if ("error" in res) return setListError(res.error);
      setListError(null);
      if (buy.supplyId === item.id) setBuy(blankBuy());
      if (itemDraft.id === item.id) setItemDraft(blankItem());
      if (historyItem === item.id) setHistoryItem("");
      onChanged("Item deleted");
    });
  }

  return (
    <div className="space-y-6">
      <Section
        title={`Regular items for ${childName}`}
        description="What you buy again and again, how long each one lasts, and what it costs a month. Kept separate from Monthly expenses, so nothing is added there."
        action={<MonthNavigator monthKey={monthKey} onChange={onMonthKey} />}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Money needed per month (approx.)"
            value={formatINR(Math.round(perMonth))}
            note={`${active.length} item${active.length === 1 ? "" : "s"}${unpriced ? ` · ${unpriced} without a price` : ""}`}
          />
          <Stat label={`Spent in ${formatMonthLabel(monthKey)}`} value={formatINR(monthTotal)} note={`${monthTimes} purchase${monthTimes === 1 ? "" : "s"}`} />
          <Stat
            label={`Still to buy in ${formatMonthLabel(thisMonth)} (approx.)`}
            value={formatINR(Math.round(stillAmount))}
            tone={stillAmount > 0 ? "warn" : undefined}
            note={stillItems.length ? stillItems.map((r) => `${r.item.name} ${r.still.times}×`).join(", ") : "Nothing due before month end"}
          />
          <Stat
            label={`Likely total for ${formatMonthLabel(thisMonth)}`}
            value={formatINR(Math.round(spentThisMonth + stillAmount))}
            note={`${formatINR(spentThisMonth)} spent so far`}
          />
        </div>

        {supplies.length ? (
          <form id="baby-supply-buy" className="mt-5 grid scroll-mt-24 gap-3 rounded-xl border border-line p-4 sm:grid-cols-2 lg:grid-cols-5" onSubmit={submitBuy}>
            <p className="text-sm font-semibold text-ink sm:col-span-2 lg:col-span-5">{buy.id ? "Edit purchase" : "Add a purchase"}</p>
            <Field label="Item">
              <select className="field" value={buy.supplyId} required onChange={(e) => setBuy({ ...buy, supplyId: e.target.value })}>
                <option value="">Pick an item</option>
                {supplies
                  .filter((s) => s.active || s.id === buy.supplyId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Bought on">
              <input className="field" type="date" value={buy.date} max={today} required onChange={(e) => setBuy({ ...buy, date: e.target.value })} />
            </Field>
            <Field label="Price paid">
              <NumInput money value={buy.price} onChange={(v) => setBuy({ ...buy, price: v })} />
            </Field>
            <div>
              <Field label="Finishes on (approx.)">
                <input className="field" type="date" value={buy.endDate} min={buy.date} onChange={(e) => setBuy({ ...buy, endDate: e.target.value })} />
              </Field>
              {suggestedEnd && suggestedDays && buy.endDate !== suggestedEnd ? (
                <button type="button" className="mt-1 text-left text-xs text-mint hover:underline" onClick={() => setBuy({ ...buy, endDate: suggestedEnd })}>
                  Usually lasts {days(suggestedDays)}: use {formatEntryDate(suggestedEnd)}
                </button>
              ) : null}
            </div>
            <Field label="Note (optional)">
              <input className="field" value={buy.note} maxLength={300} placeholder="Brand, size, shop…" onChange={(e) => setBuy({ ...buy, note: e.target.value })} />
            </Field>
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-5">
              <button type="submit" className="btn-primary px-4 py-2 text-sm" disabled={pending}>
                {buy.id ? "Update purchase" : "Add purchase"}
              </button>
              {buy.id ? (
                <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => setBuy(blankBuy())}>
                  Cancel
                </button>
              ) : null}
              {buyError ? (
                <p role="alert" className="text-sm text-coral">
                  {buyError}
                </p>
              ) : (
                <p className="text-xs text-ink-soft">No finish date? It counts as finished the day you buy the next one.</p>
              )}
            </div>
          </form>
        ) : null}
      </Section>

      <Section title="Items to buy" description={`Times bought and money spent are for ${formatMonthLabel(monthKey)}. Estimates use a 30-day month and your last 6 purchases.`}>
        {listError ? (
          <p role="alert" className="mb-3 text-sm text-coral">
            {listError}
          </p>
        ) : null}
        {rows.length === 0 ? (
          <p className="text-sm text-ink-soft">No items yet. Add the first one below, then record each purchase.</p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[54rem] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-ink-soft">
                  <th className="py-2 pr-3 font-medium">Item</th>
                  <th className="py-2 pr-3 font-medium">Runs out</th>
                  <th className="py-2 pr-3 text-right font-medium">Times bought</th>
                  <th className="py-2 pr-3 text-right font-medium">Spent</th>
                  <th className="py-2 pr-3 text-right font-medium">One lasts</th>
                  <th className="py-2 pr-3 text-right font-medium">Average price</th>
                  <th className="py-2 pr-3 text-right font-medium">Needed per month</th>
                  <th className="py-2 font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ item, est, month }) => (
                  <tr key={item.id} className={`border-b border-line/60 align-top ${item.active ? "" : "opacity-60"}`}>
                    <td className="py-2.5 pr-3 font-medium text-ink">{item.name}</td>
                    <td className="py-2.5 pr-3">
                      <DueBadge item={item} est={est} today={today} />
                      {item.active && est.nextDue ? (
                        <span className="mt-1 block text-xs text-ink-soft">
                          {est.dueIsGuess ? "about " : ""}
                          {formatEntryDate(est.nextDue)}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-ink">{month.times || "—"}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-ink">{month.amount ? formatINR(month.amount) : "—"}</td>
                    <td className="py-2.5 pr-3 text-right text-ink-soft">{est.basis === "history" || item.plannedDays ? days(Math.round(est.cycleDays)) : "—"}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-ink-soft">{est.basis === "none" ? "—" : formatINR(Math.round(est.pricePerPurchase))}</td>
                    <td className="py-2.5 pr-3 text-right">
                      {item.active ? (
                        <>
                          <span className="font-mono font-semibold text-ink">{est.basis === "none" ? "—" : formatINR(Math.round(est.monthly))}</span>
                          <span className="block text-xs text-ink-soft">
                            {est.basis === "none" ? "" : `${times(est.timesPerMonth)}, `}
                            {BASIS_NOTE[est.basis]}
                          </span>
                        </>
                      ) : (
                        <span className="text-ink-soft">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-2.5 text-right">
                      {item.active ? (
                        <button type="button" className="text-sm text-mint hover:underline" onClick={() => startBuy(item)}>
                          Bought it
                        </button>
                      ) : null}
                      <button type="button" className="ml-3 text-sm text-mint hover:underline" aria-label={`Edit ${item.name}`} onClick={() => editItem(item)}>
                        Edit
                      </button>
                      <button type="button" className="ml-3 text-sm text-coral hover:underline" aria-label={`Delete ${item.name}`} disabled={pending} onClick={() => removeItem(item)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold text-ink">
                  <td className="py-2.5 pr-3" colSpan={2}>
                    Total
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono">{monthTimes}</td>
                  <td className="py-2.5 pr-3 text-right font-mono">{formatINR(monthTotal)}</td>
                  <td colSpan={2} />
                  <td className="py-2.5 pr-3 text-right font-mono">{formatINR(Math.round(perMonth))}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <form id="baby-supply-item" className="mt-5 grid scroll-mt-24 gap-3 rounded-xl border border-line p-4 sm:grid-cols-3" onSubmit={submitItem}>
          <p className="text-sm font-semibold text-ink sm:col-span-3">{itemDraft.id ? "Edit item" : "Add an item to the list"}</p>
          <Field label="Item name">
            <input className="field" value={itemDraft.name} required maxLength={60} placeholder="e.g. Diapers" onChange={(e) => setItemDraft({ ...itemDraft, name: e.target.value })} />
          </Field>
          <Field label="Usual price (optional)" hint="Used until you record a purchase">
            <NumInput money value={itemDraft.plannedPrice} onChange={(v) => setItemDraft({ ...itemDraft, plannedPrice: v })} />
          </Field>
          <Field label="Lasts about (optional)" hint="Used until a purchase has finished">
            <NumInput value={itemDraft.plannedDays} suffix="days" min={1} step="1" className="!pr-14" onChange={(v) => setItemDraft({ ...itemDraft, plannedDays: v })} />
          </Field>
          {!itemDraft.id && unused.length ? (
            <div className="flex flex-wrap items-center gap-1.5 sm:col-span-3">
              <span className="text-xs text-ink-soft">Common items:</span>
              {unused.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="rounded-full border border-line px-3 py-1 text-xs text-ink-soft hover:bg-paper-deep/60 hover:text-ink"
                  onClick={() => setItemDraft({ ...itemDraft, name: n })}
                >
                  {n}
                </button>
              ))}
            </div>
          ) : null}
          {itemDraft.id ? (
            <label className="flex items-center gap-2 text-sm text-ink sm:col-span-3">
              <input type="checkbox" checked={itemDraft.active} onChange={(e) => setItemDraft({ ...itemDraft, active: e.target.checked })} />
              Still buying (untick when the baby no longer needs it; the history stays)
            </label>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
            <button type="submit" className="btn-primary px-4 py-2 text-sm" disabled={pending}>
              {itemDraft.id ? "Update item" : "Add item"}
            </button>
            {itemDraft.id ? (
              <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => setItemDraft(blankItem())}>
                Cancel
              </button>
            ) : null}
            {itemError ? (
              <p role="alert" className="text-sm text-coral">
                {itemError}
              </p>
            ) : null}
          </div>
        </form>
      </Section>

      {supplies.length ? (
        <>
          <Section title="Month on month" description="Spending on regular items. Click a bar to open that month.">
            <MonthBars months={months} selected={monthKey} onSelect={onMonthKey} />
          </Section>

          <Section
            title={historyItem ? `All purchases: ${supplies.find((s) => s.id === historyItem)?.name ?? ""}` : `Purchases in ${formatMonthLabel(monthKey)}`}
            description={`${history.length} purchase${history.length === 1 ? "" : "s"}, ${formatINR(historyTotal)} in total.`}
            action={
              <select className="field max-w-56" aria-label="Show purchases of" value={historyItem} onChange={(e) => setHistoryItem(e.target.value)}>
                <option value="">All items, this month</option>
                {supplies.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}, all months
                  </option>
                ))}
              </select>
            }
          >
            {history.length === 0 ? (
              <p className="text-sm text-ink-soft">No purchases here yet.</p>
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[44rem] text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs text-ink-soft">
                      <th className="py-2 pr-3 font-medium">Bought on</th>
                      <th className="py-2 pr-3 font-medium">Item</th>
                      <th className="py-2 pr-3 text-right font-medium">Price</th>
                      <th className="py-2 pr-3 font-medium">Finishes on</th>
                      <th className="py-2 pr-3 text-right font-medium">Lasts</th>
                      <th className="py-2 pr-3 font-medium">Note</th>
                      <th className="py-2 font-medium">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map(({ item, purchase: p, end }) => (
                      <tr key={p.id} className="border-b border-line/60 align-top">
                        <td className="whitespace-nowrap py-2.5 pr-3 text-ink">{formatEntryDate(p.date)}</td>
                        <td className="py-2.5 pr-3 text-ink">{item.name}</td>
                        <td className="py-2.5 pr-3 text-right font-mono text-ink">{formatINR(p.price)}</td>
                        <td className="py-2.5 pr-3 text-ink-soft">
                          {end ? (
                            <>
                              {formatEntryDate(end)}
                              {p.endDate ? null : <span className="block text-xs">when the next was bought</span>}
                            </>
                          ) : (
                            <button type="button" className="text-mint hover:underline" onClick={() => editBuy(item, p)}>
                              Add finish date
                            </button>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-right text-ink-soft">{end ? days(Math.max(1, daysBetween(p.date, end))) : "—"}</td>
                        <td className="py-2.5 pr-3 text-ink-soft">{p.note || "—"}</td>
                        <td className="whitespace-nowrap py-2.5 text-right">
                          <button type="button" className="text-sm text-mint hover:underline" aria-label={`Edit ${item.name} purchase`} onClick={() => editBuy(item, p)}>
                            Edit
                          </button>
                          <button type="button" className="ml-3 text-sm text-coral hover:underline" aria-label={`Delete ${item.name} purchase`} disabled={pending} onClick={() => removeBuy(p.id)}>
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </>
      ) : null}
    </div>
  );
}
