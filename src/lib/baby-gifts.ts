/**
 * Baby gifts: what the child received (cash or things), grouped by event,
 * and where the cash was put to work. Pure maths only; the server actions in
 * lib/actions/baby-gifts.ts store the rows.
 *
 * Amounts are in rupees. Rates are percentages per year (7 = 7%).
 */

/* -------------------------------------------------------------------- gifts */

export const CASH_KIND = "Cash";
export const OTHER_KIND = "Other";
export const OTHER_EVENT = "Other";

/** Gift types. "Cash" asks for an amount; everything else asks what it was. */
export const GIFT_KINDS = [CASH_KIND, "Gold", "Silver", "Clothes", "Toys", "Baby gear", "Gift voucher", OTHER_KIND] as const;
/** Kinds that are weighed (grams). */
export const METAL_KINDS = ["Gold", "Silver"];

export const GIFT_EVENTS = [
  "Birth / hospital visit",
  "Naming ceremony",
  "Cradle ceremony",
  "Annaprasana",
  "Ear piercing",
  "Mundan / first haircut",
  "First birthday",
  "Birthday",
  "Festival",
  OTHER_EVENT,
] as const;

export const GIFT_RELATIONS = [
  "Grandparents (father's side)",
  "Grandparents (mother's side)",
  "Uncle / Aunt",
  "Cousin",
  "Relative",
  "Friend",
  "Colleague",
  "Neighbour",
];

export function isPresetKind(value: string) {
  return (GIFT_KINDS as readonly string[]).includes(value);
}
export function isPresetEvent(value: string) {
  return (GIFT_EVENTS as readonly string[]).includes(value);
}

export type ChildGiftRow = {
  id: string;
  date: string;
  event: string;
  kind: string;
  giver: string;
  relation: string;
  /** Cash amount, or the estimated value of a thing (0 when not known). */
  amount: number;
  /** What the thing was, e.g. "Gold chain". Empty for cash. */
  item: string;
  /** Grams, for gold and silver. */
  weightGrams: number | null;
  note: string;
};

export const isCash = (g: Pick<ChildGiftRow, "kind">) => g.kind === CASH_KIND;

export type EventSummary = {
  event: string;
  cash: number;
  itemValue: number;
  items: number;
  gifts: number;
  givers: number;
  goldGrams: number;
  silverGrams: number;
  firstDate: string;
};

export function giftTotals(rows: ChildGiftRow[]) {
  const cashRows = rows.filter(isCash);
  const itemRows = rows.filter((g) => !isCash(g));
  const grams = (kind: string) => itemRows.filter((g) => g.kind === kind).reduce((t, g) => t + (g.weightGrams ?? 0), 0);
  return {
    cash: cashRows.reduce((t, g) => t + g.amount, 0),
    itemValue: itemRows.reduce((t, g) => t + g.amount, 0),
    items: itemRows.length,
    unvalued: itemRows.filter((g) => g.amount <= 0).length,
    gifts: rows.length,
    givers: new Set(rows.map((g) => g.giver.trim().toLowerCase()).filter(Boolean)).size,
    goldGrams: grams("Gold"),
    silverGrams: grams("Silver"),
  };
}

export function summariseByEvent(rows: ChildGiftRow[]): EventSummary[] {
  const groups = new Map<string, ChildGiftRow[]>();
  for (const g of rows) groups.set(g.event, [...(groups.get(g.event) ?? []), g]);
  return [...groups.entries()]
    .map(([event, list]) => {
      const t = giftTotals(list);
      return {
        event,
        cash: t.cash,
        itemValue: t.itemValue,
        items: t.items,
        gifts: t.gifts,
        givers: t.givers,
        goldGrams: t.goldGrams,
        silverGrams: t.silverGrams,
        firstDate: list.map((g) => g.date).sort()[0] ?? "",
      };
    })
    .sort((a, b) => b.cash + b.itemValue - (a.cash + a.itemValue));
}

/** People ranked by what they gave (cash plus estimated value). */
export function topGivers(rows: ChildGiftRow[], limit = 5) {
  const map = new Map<string, { giver: string; relation: string; total: number; gifts: number }>();
  for (const g of rows) {
    const key = g.giver.trim().toLowerCase();
    if (!key) continue;
    const prev = map.get(key) ?? { giver: g.giver.trim(), relation: g.relation, total: 0, gifts: 0 };
    prev.total += g.amount;
    prev.gifts += 1;
    if (!prev.relation && g.relation) prev.relation = g.relation;
    map.set(key, prev);
  }
  return [...map.values()].sort((a, b) => b.total - a.total || b.gifts - a.gifts).slice(0, limit);
}

/** Colour slot per event, fixed by total received so it stays put across filters. */
export function eventColorMap(summaries: EventSummary[]): Map<string, string> {
  const map = new Map<string, string>();
  summaries.slice(0, 6).forEach((s, i) => map.set(s.event, `var(--cat-${i + 1})`));
  return map;
}

/* -------------------------------------------------------------- investments */

export const INSTRUMENTS = [
  { id: "Fixed deposit", mode: "fixed" },
  { id: "Recurring deposit", mode: "fixed" },
  { id: "Sukanya Samriddhi (SSY)", mode: "fixed" },
  { id: "PPF", mode: "fixed" },
  { id: "Post office scheme", mode: "fixed" },
  { id: "Bonds / NCD", mode: "fixed" },
  { id: "Mutual fund", mode: "flexible" },
  { id: "Stocks", mode: "flexible" },
  { id: "Gold / SGB / Gold ETF", mode: "flexible" },
  { id: "Savings account", mode: "flexible" },
  { id: "Other", mode: "flexible" },
] as const;

export type InvestMode = "fixed" | "flexible";
export type Compounding = "monthly" | "quarterly" | "half-yearly" | "yearly" | "simple";
export const COMPOUNDING: { id: Compounding; label: string; perYear: number }[] = [
  { id: "quarterly", label: "Quarterly (most bank FDs)", perYear: 4 },
  { id: "monthly", label: "Monthly", perYear: 12 },
  { id: "half-yearly", label: "Half-yearly", perYear: 2 },
  { id: "yearly", label: "Yearly (PPF, SSY)", perYear: 1 },
  { id: "simple", label: "Simple interest (paid out)", perYear: 0 },
];

export type Flow = { id: string; date: string; type: "invest" | "withdraw"; amount: number; note: string };

export type InvestmentData = {
  /** Fixed */
  ratePct: number;
  tenureMonths: number;
  compounding: Compounding;
  /** Flexible: every money in and out after the first amount. */
  flows: Flow[];
  /** Flexible: what it is worth now if still held (0 when fully withdrawn). */
  currentValue: number;
  valueDate: string;
  /** Shared assumptions */
  inflationPct: number;
  taxPct: number;
  /** What a plain bank FD would have paid, the yardstick for flexible verdicts. */
  benchmarkPct: number;
};

export type ChildInvestmentRow = {
  id: string;
  event: string;
  instrument: string;
  institution: string;
  mode: InvestMode;
  startDate: string;
  amount: number;
  closed: boolean;
  note: string;
  data: InvestmentData;
};

export function defaultInvestmentData(): InvestmentData {
  return {
    ratePct: 7,
    tenureMonths: 60,
    compounding: "quarterly",
    flows: [],
    currentValue: 0,
    valueDate: "",
    inflationPct: 6,
    taxPct: 0,
    benchmarkPct: 7,
  };
}

function n(value: unknown, fallback: number, min = 0, max = 1e12) {
  const v = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}
const isoDate = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

export function sanitizeInvestmentData(input: unknown): InvestmentData {
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const d = defaultInvestmentData();
  return {
    ratePct: n(raw.ratePct, d.ratePct, 0, 40),
    tenureMonths: Math.round(n(raw.tenureMonths, d.tenureMonths, 1, 600)),
    compounding: COMPOUNDING.some((c) => c.id === raw.compounding) ? (raw.compounding as Compounding) : d.compounding,
    flows: (Array.isArray(raw.flows) ? raw.flows.slice(0, 500) : [])
      .map((f) => {
        const row = f && typeof f === "object" ? (f as Record<string, unknown>) : {};
        return {
          id: typeof row.id === "string" && row.id ? row.id.slice(0, 40) : Math.random().toString(36).slice(2, 10),
          date: isoDate(row.date),
          type: row.type === "withdraw" ? ("withdraw" as const) : ("invest" as const),
          amount: n(row.amount, 0, 0, 1e10),
          note: typeof row.note === "string" ? row.note.slice(0, 200).trim() : "",
        };
      })
      .filter((f) => f.date && f.amount > 0)
      .sort((a, b) => a.date.localeCompare(b.date)),
    currentValue: n(raw.currentValue, 0, 0, 1e11),
    valueDate: isoDate(raw.valueDate),
    inflationPct: n(raw.inflationPct, d.inflationPct, 0, 30),
    taxPct: n(raw.taxPct, d.taxPct, 0, 50),
    benchmarkPct: n(raw.benchmarkPct, d.benchmarkPct, 0, 30),
  };
}

const DAY_MS = 86400000;
function toTime(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
}
export function yearsBetween(a: string, b: string) {
  return Math.max(0, (toTime(b) - toTime(a)) / DAY_MS / 365.2425);
}
export function addMonths(iso: string, months: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1 + months, d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Value of a fixed-rate amount after `years`. */
export function fixedValue(principal: number, ratePct: number, years: number, compounding: Compounding) {
  const r = ratePct / 100;
  const per = COMPOUNDING.find((c) => c.id === compounding)?.perYear ?? 4;
  if (per === 0) return principal * (1 + r * years);
  return principal * Math.pow(1 + r / per, per * years);
}

/** Annualised return (XIRR) of dated cash flows: money in negative, money out positive. */
export function xirr(flows: { date: string; amount: number }[]): number | null {
  if (flows.length < 2 || !flows.some((f) => f.amount < 0) || !flows.some((f) => f.amount > 0)) return null;
  const t0 = toTime(flows[0].date);
  const years = flows.map((f) => (toTime(f.date) - t0) / DAY_MS / 365.2425);
  if (Math.max(...years) <= 0) return null;
  const npv = (rate: number) => flows.reduce((t, f, i) => t + f.amount / Math.pow(1 + rate, years[i]), 0);
  // Bisection: NPV falls as the rate rises for an invest-then-withdraw pattern.
  let lo = -0.9999;
  let hi = 10;
  let fLo = npv(lo);
  if (fLo * npv(hi) > 0) return null;
  for (let i = 0; i < 200; i += 1) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid);
    if (Math.abs(fMid) < 1e-7) return mid;
    if (fLo * fMid < 0) hi = mid;
    else {
      lo = mid;
      fLo = fMid;
    }
  }
  return (lo + hi) / 2;
}

/** Inflation-adjusted rate: what the money gains in buying power each year. */
export function realRate(nominal: number, inflation: number) {
  return (1 + nominal) / (1 + inflation) - 1;
}

export type VerdictTone = "safe" | "tight" | "debt" | "neutral";
export type Verdict = { tone: VerdictTone; title: string; detail: string; tips: string[] };

export type FixedResult = {
  maturityDate: string;
  years: number;
  maturity: number;
  interest: number;
  tax: number;
  maturityAfterTax: number;
  valueToday: number;
  effectivePct: number;
  realPct: number;
  /** Maturity after tax, in today's buying power. */
  maturityReal: number;
  verdict: Verdict;
};

export function analyseFixed(inv: ChildInvestmentRow, today: string, gender = ""): FixedResult {
  const d = inv.data;
  const years = d.tenureMonths / 12;
  const maturity = fixedValue(inv.amount, d.ratePct, years, d.compounding);
  const interest = maturity - inv.amount;
  const tax = Math.max(0, interest) * (d.taxPct / 100);
  const maturityAfterTax = maturity - tax;
  const elapsed = Math.min(years, yearsBetween(inv.startDate, today));
  const valueToday = inv.closed ? maturityAfterTax : fixedValue(inv.amount, d.ratePct, elapsed, d.compounding);
  const effective = inv.amount > 0 && years > 0 ? Math.pow(maturityAfterTax / inv.amount, 1 / years) - 1 : 0;
  const real = realRate(effective, d.inflationPct / 100);
  const maturityReal = maturityAfterTax / Math.pow(1 + d.inflationPct / 100, years);

  const tips: string[] = [];
  let verdict: Verdict;
  const realPct = real * 100;
  if (realPct < 0) {
    verdict = {
      tone: "debt",
      title: "Losing to inflation",
      detail: `After ${d.taxPct ? "tax and " : ""}inflation this shrinks by ${Math.abs(realPct).toFixed(1)}% a year in buying power. ${compactRupees(maturityAfterTax)} at maturity will buy only what ${compactRupees(maturityReal)} buys today.`,
      tips,
    };
  } else if (realPct < 1.5) {
    verdict = {
      tone: "tight",
      title: "Safe, but only keeps pace",
      detail: `It beats inflation by just ${realPct.toFixed(1)}% a year. Your capital is safe, but it barely grows in real terms.`,
      tips,
    };
  } else {
    verdict = {
      tone: "safe",
      title: "Good decision",
      detail: `It beats inflation by ${realPct.toFixed(1)}% a year after tax — a guaranteed real gain. ${compactRupees(maturityAfterTax)} at maturity is worth ${compactRupees(maturityReal)} in today's money.`,
      tips,
    };
  }
  if (d.taxPct > 0 && /deposit|bond/i.test(inv.instrument))
    tips.push("FD / RD / bond interest is taxed at your slab every year. Tax-free options like PPF or SSY keep all the growth.");
  if (years >= 7 && realPct < 3)
    tips.push(`This is locked for ${years.toFixed(0)} years. Over 7+ years a diversified equity index fund has usually beaten fixed income — consider splitting new money between both.`);
  if (gender === "girl" && !/sukanya|ssy/i.test(inv.instrument))
    tips.push("Sukanya Samriddhi gives one of the highest government-backed, tax-free rates for a girl child — worth comparing.");
  if (years <= 3 && realPct >= 0)
    tips.push("For money needed within 3 years, a fixed deposit is the right kind of choice — safety matters more than return.");
  return {
    maturityDate: addMonths(inv.startDate, d.tenureMonths),
    years,
    maturity,
    interest,
    tax,
    maturityAfterTax,
    valueToday,
    effectivePct: effective * 100,
    realPct,
    maturityReal,
    verdict,
  };
}

export type FlexibleResult = {
  invested: number;
  withdrawn: number;
  holding: number;
  gain: number;
  gainAfterTax: number;
  absolutePct: number;
  xirrPct: number | null;
  realPct: number | null;
  years: number;
  endDate: string;
  /** Rupee value of the money put in, had it only kept up with inflation. */
  inflationTarget: number;
  /** What the same flows would be worth in an FD at the benchmark rate. */
  benchmarkValue: number;
  timeline: { date: string; type: "invest" | "withdraw" | "value"; amount: number; note: string }[];
  verdict: Verdict;
};

export function analyseFlexible(inv: ChildInvestmentRow, today: string): FlexibleResult {
  const d = inv.data;
  const flows: Flow[] = [
    { id: "start", date: inv.startDate, type: "invest" as const, amount: inv.amount, note: "First investment" },
    ...d.flows,
  ].sort((a, b) => a.date.localeCompare(b.date));
  const invested = flows.filter((f) => f.type === "invest").reduce((t, f) => t + f.amount, 0);
  const withdrawn = flows.filter((f) => f.type === "withdraw").reduce((t, f) => t + f.amount, 0);
  const holding = inv.closed ? 0 : d.currentValue;
  const lastFlow = flows[flows.length - 1]?.date ?? inv.startDate;
  const endDate = holding > 0 ? d.valueDate || today : lastFlow;
  const gain = withdrawn + holding - invested;
  const tax = Math.max(0, gain) * (d.taxPct / 100);
  const gainAfterTax = gain - tax;

  const cash = flows.map((f) => ({ date: f.date, amount: f.type === "invest" ? -f.amount : f.amount }));
  if (holding > 0) cash.push({ date: endDate, amount: holding });
  // Tax comes off the last money that comes out.
  const lastOut = [...cash].reverse().find((c) => c.amount > 0);
  if (lastOut) lastOut.amount -= tax;
  const rate = xirr(cash.sort((a, b) => a.date.localeCompare(b.date)));
  const real = rate === null ? null : realRate(rate, d.inflationPct / 100);
  const years = yearsBetween(flows[0].date, endDate);

  // Each rupee in and out compounded to the end date at inflation / the FD rate.
  const grow = (pct: number) =>
    flows.reduce((t, f) => {
      const v = f.amount * Math.pow(1 + pct / 100, yearsBetween(f.date, endDate));
      return f.type === "invest" ? t + v : t - v;
    }, 0);
  const inflationTarget = grow(d.inflationPct);
  const benchmarkValue = grow(d.benchmarkPct);

  const tips: string[] = [];
  let verdict: Verdict;
  const xp = rate === null ? null : rate * 100;
  const rp = real === null ? null : real * 100;
  if (invested <= 0) {
    verdict = { tone: "neutral", title: "Add the amount invested", detail: "Enter what went in to see the result.", tips };
  } else if (holding <= 0 && withdrawn <= 0) {
    verdict = { tone: "neutral", title: "Add today's value", detail: "Enter what it is worth now, or the withdrawals, to judge the result.", tips };
  } else if (gain < 0) {
    verdict = {
      tone: "debt",
      title: "In loss",
      detail: `You are down ${compactRupees(Math.abs(gain))} (${((gain / invested) * 100).toFixed(1)}%) over ${yearsLabel(years)}.`,
      tips,
    };
  } else if (xp === null || rp === null) {
    verdict = { tone: "neutral", title: "Too early to judge", detail: "Not enough time has passed to annualise the return.", tips };
  } else if (rp < 0) {
    verdict = {
      tone: "debt",
      title: "Profit on paper, loss in real terms",
      detail: `${xp.toFixed(1)}% a year is below ${d.inflationPct}% inflation, so the money buys less than when you put it in.`,
      tips,
    };
  } else if (xp < d.benchmarkPct) {
    verdict = {
      tone: "tight",
      title: "Beat inflation, but an FD would have done better",
      detail: `${xp.toFixed(1)}% a year beats inflation by ${rp.toFixed(1)}%, but a ${d.benchmarkPct}% FD with the same deposits and withdrawals would have left about ${compactRupees(Math.max(0, benchmarkValue - holding))} more — with no risk.`,
      tips,
    };
  } else {
    verdict = {
      tone: "safe",
      title: "Good financial decision",
      detail: `${xp.toFixed(1)}% a year beats inflation by ${rp.toFixed(1)}% and the ${d.benchmarkPct}% FD yardstick. Net profit ${compactRupees(gainAfterTax)}${d.taxPct ? " after tax" : ""}.`,
      tips,
    };
  }
  if (years > 0 && years < 1 && /fund|stock|gold/i.test(inv.instrument))
    tips.push("Less than a year in — market returns swing a lot in the short run. Judge equity over 5+ years.");
  if (holding > 0 && withdrawn > 0) tips.push("Part is still invested; the verdict uses today's value for what remains.");
  if (/savings/i.test(inv.instrument) && years >= 1)
    tips.push("Money parked in a savings account for over a year usually trails inflation. Move it to an FD, PPF or index fund.");
  return {
    invested,
    withdrawn,
    holding,
    gain,
    gainAfterTax,
    absolutePct: invested > 0 ? (gain / invested) * 100 : 0,
    xirrPct: xp,
    realPct: rp,
    years,
    endDate,
    inflationTarget,
    benchmarkValue,
    timeline: [
      ...flows.map((f) => ({ date: f.date, type: f.type, amount: f.amount, note: f.note })),
      ...(holding > 0 ? [{ date: endDate, type: "value" as const, amount: holding, note: "Value now" }] : []),
    ],
    verdict,
  };
}

/** Money put in, money it is worth now, and its share of gifts per event. */
export function investmentSummary(inv: ChildInvestmentRow, today: string, gender = "") {
  if (inv.mode === "fixed") {
    const r = analyseFixed(inv, today, gender);
    return { invested: inv.amount, valueNow: r.valueToday, projected: r.maturityAfterTax, realPct: r.realPct, verdict: r.verdict };
  }
  const r = analyseFlexible(inv, today);
  return { invested: r.invested - r.withdrawn, valueNow: r.holding, projected: r.holding, realPct: r.realPct, verdict: r.verdict };
}

/** Principal still at work per gift event ("" = not tied to one event). */
export function investedByEvent(investments: ChildInvestmentRow[], today: string) {
  const map = new Map<string, number>();
  for (const inv of investments) {
    if (inv.closed) continue;
    const put = Math.max(0, investmentSummary(inv, today).invested);
    map.set(inv.event, (map.get(inv.event) ?? 0) + put);
  }
  return map;
}

export function yearsLabel(years: number) {
  if (years < 1) {
    const m = Math.max(0, Math.round(years * 12));
    return `${m} month${m === 1 ? "" : "s"}`;
  }
  return `${years.toFixed(1)} years`;
}

function compactRupees(amount: number) {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(1)}k`;
  return `${sign}₹${Math.round(abs)}`;
}
