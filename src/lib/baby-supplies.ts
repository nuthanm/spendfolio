/**
 * Things bought again and again for the baby (diapers, wipes, formula…).
 * Each purchase covers the days from when it was bought until it finished; the
 * monthly estimate comes from what those covered days cost.
 */
import { addDays } from "@/lib/baby";

/** Estimates use a 30-day month, so "lasts 15 days" reads as twice a month. */
export const MONTH_DAYS = 30;
/** Only recent purchases shape the estimate: a growing baby's needs change. */
const RECENT_PURCHASES = 6;

export const SUPPLY_SUGGESTIONS = ["Diapers", "Wipes", "Formula", "Baby food", "Baby soap", "Baby lotion", "Baby shampoo", "Detergent"] as const;

export type SupplyPurchase = {
  id: string;
  date: string;
  /** Total paid. */
  price: number;
  /** Approximate finish date, "" when not known. */
  endDate: string;
  note: string;
};

export type SupplyRow = {
  id: string;
  name: string;
  plannedPrice: number | null;
  plannedDays: number | null;
  active: boolean;
  /** Oldest first. */
  purchases: SupplyPurchase[];
};

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** When a purchase ran out: its own finish date, else the day the next one was bought. */
export function purchaseEnd(purchases: SupplyPurchase[], index: number): string | null {
  return purchases[index].endDate || purchases[index + 1]?.date || null;
}

/** history = learnt from purchases; planned = from the item's own numbers; assumed = once a month. */
export type EstimateBasis = "history" | "planned" | "assumed" | "none";

export type SupplyEstimate = {
  basis: EstimateBasis;
  /** Days one purchase lasts. */
  cycleDays: number;
  timesPerMonth: number;
  pricePerPurchase: number;
  monthly: number;
  /** When the latest purchase runs out; null when never bought. */
  nextDue: string | null;
  /** nextDue was worked out, not typed in. */
  dueIsGuess: boolean;
};

export function estimateSupply(item: SupplyRow): SupplyEstimate {
  const { purchases } = item;
  const last = purchases[purchases.length - 1];

  const finished = purchases.flatMap((p, i) => {
    const end = purchaseEnd(purchases, i);
    return end ? [{ start: p.date, end: end > p.date ? end : addDays(p.date, 1), price: p.price }] : [];
  });
  const recent = finished.slice(-RECENT_PURCHASES);

  let basis: EstimateBasis;
  let cycleDays: number;
  let pricePerPurchase: number;
  if (recent.length) {
    // Days covered, counting overlaps once, so two packs bought together aren't double the days.
    let covered = 0;
    let until = recent[0].start;
    for (const r of recent) {
      const from = r.start > until ? r.start : until;
      if (r.end > from) {
        covered += daysBetween(from, r.end);
        until = r.end;
      }
    }
    basis = "history";
    cycleDays = covered / recent.length;
    pricePerPurchase = recent.reduce((t, r) => t + r.price, 0) / recent.length;
  } else {
    const price = last?.price ?? item.plannedPrice;
    basis = price === null ? "none" : item.plannedDays ? "planned" : "assumed";
    cycleDays = item.plannedDays ?? MONTH_DAYS;
    pricePerPurchase = price ?? 0;
  }

  let nextDue: string | null = null;
  let dueIsGuess = false;
  if (last) {
    dueIsGuess = !last.endDate;
    nextDue = last.endDate || addDays(last.date, Math.max(1, Math.round(cycleDays)));
    for (const p of purchases) {
      if (p.endDate > nextDue) {
        nextDue = p.endDate;
        dueIsGuess = false;
      }
    }
  }

  const timesPerMonth = MONTH_DAYS / cycleDays;
  return { basis, cycleDays, timesPerMonth, pricePerPurchase, monthly: timesPerMonth * pricePerPurchase, nextDue, dueIsGuess };
}

/** Purchases still expected from today until the end of the current month. */
export function stillToBuy(item: SupplyRow, est: SupplyEstimate, today: string): { times: number; amount: number } {
  if (!item.active) return { times: 0, amount: 0 };
  const month = today.slice(0, 7);
  const step = Math.max(1, Math.round(est.cycleDays));
  let due = est.nextDue && est.nextDue > today ? est.nextDue : today;
  let times = 0;
  while (due.slice(0, 7) === month) {
    times += 1;
    due = addDays(due, step);
  }
  return { times, amount: times * est.pricePerPurchase };
}

export function monthSpend(item: SupplyRow, monthKey: string) {
  const rows = item.purchases.filter((p) => p.date.startsWith(monthKey));
  return { times: rows.length, amount: rows.reduce((t, p) => t + p.price, 0) };
}
