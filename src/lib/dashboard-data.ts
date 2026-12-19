import { prisma } from "@/lib/db";
import {
  buildFinancialYearMonths,
  currentMonthKey,
  formatFinancialYearLabel,
  formatMonthLabel,
  formatMonthShortLabel,
  getFinancialYearStartYear,
} from "@/lib/dates";
import { computeHealth, daysUntil } from "@/lib/finance";
import { parseHouseDetails } from "@/lib/house";
import { buildOutflow } from "@/lib/outflow";

const OVERRIDE_PREFIX = "__override__:";

function sourceIdFromOverrideCadence(cadence: string) {
  if (!cadence.startsWith(OVERRIDE_PREFIX)) return null;
  const sourceId = cadence.slice(OVERRIDE_PREFIX.length);
  return sourceId || null;
}

function toDateOnly(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function toDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

function parseDateKey(dateStr: string) {
  const [yRaw, mRaw, dRaw] = dateStr.split("-");
  const y = Number(yRaw);
  const m = Number(mRaw);
  const d = Number(dRaw);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
}

function lastDayOfMonth(year: number, month1Based: number) {
  return new Date(year, month1Based, 0).getDate();
}

function nextMonthlyDateFromAnchor(anchorDateStr: string, today = new Date()) {
  const parsed = parseDateKey(anchorDateStr);
  if (!parsed) return anchorDateStr;

  const todayDate = toDateOnly(today);
  const anchorDate = toDateOnly(new Date(anchorDateStr + "T00:00:00"));
  if (Number.isNaN(anchorDate.getTime())) return anchorDateStr;
  if (anchorDate >= todayDate) return anchorDateStr;

  const anchorDay = parsed.d;
  let year = todayDate.getFullYear();
  let month = todayDate.getMonth() + 1;

  const thisMonthDay = Math.min(anchorDay, lastDayOfMonth(year, month));
  let candidate = toDateOnly(new Date(year, month - 1, thisMonthDay));

  if (candidate < todayDate) {
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    const nextMonthDay = Math.min(anchorDay, lastDayOfMonth(year, month));
    candidate = toDateOnly(new Date(year, month - 1, nextMonthDay));
  }

  return toDateKey(candidate);
}

export async function buildDashboard(userId: string, monthKey?: string, fyStartYear?: string) {
  const nowMonthKey = currentMonthKey();
  const key = monthKey || nowMonthKey;

  const [
    incomes,
    expenses,
    expenseMonthRows,
    renewalRows,
    houseProfiles,
    houseExpenses,
    childExpenseRows,
    supplyPurchaseRows,
    metalBuyRows,
  ] = await Promise.all([
    prisma.incomeSource.findMany({ where: { userId } }),
    prisma.expense.findMany({
      where: { userId, monthKey: key },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.expense.findMany({
      where: { userId },
      select: { monthKey: true, amount: true, label: true },
    }),
    prisma.expense.findMany({
      where: {
        userId,
        renewalDate: { not: null },
      },
      orderBy: [{ recurring: "desc" }, { renewalDate: "asc" }],
    }),
    prisma.houseProfile.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
    }),
    prisma.houseExpense.findMany({
      where: { userId },
      orderBy: [{ date: "desc" }],
    }),
    prisma.childExpense.findMany({
      where: { userId },
      select: { monthKey: true, date: true, amount: true },
    }),
    prisma.childSupplyPurchase.findMany({
      where: { userId },
      select: { date: true, price: true },
    }),
    prisma.metalTransaction.findMany({
      where: { userId, type: "buy" },
      select: { metalType: true, date: true, totalAmount: true },
    }),
  ]);

  const recurringIncomes = incomes.filter((income) => income.recurring);
  const oneTimeIncomes = incomes.filter(
    (income) => !income.recurring && !income.cadence.startsWith(OVERRIDE_PREFIX),
  );

  const recurringOverrides = incomes
    .filter((income) => !income.recurring && income.cadence.startsWith(OVERRIDE_PREFIX))
    .map((income) => {
      const sourceId = sourceIdFromOverrideCadence(income.cadence);
      if (!sourceId || !income.monthKey) return null;
      return {
        sourceId,
        monthKey: income.monthKey,
        amount: income.amount,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const overrideMap = new Map(recurringOverrides.map((item) => [`${item.sourceId}|${item.monthKey}`, item.amount]));

  const recurringStartBySource = new Map(
    recurringIncomes.map((income) => [income.id, currentMonthKey(income.createdAt)]),
  );

  function getMonthlyIncomeTotal(targetMonthKey: string) {
    const recurringTotal = recurringIncomes.reduce((sum, income) => {
      const startMonth = recurringStartBySource.get(income.id);
      const override = overrideMap.get(`${income.id}|${targetMonthKey}`);
      if (!override && startMonth && targetMonthKey < startMonth) return sum;
      return sum + (override ?? income.amount);
    }, 0);

    const oneTimeTotal = oneTimeIncomes
      .filter((income) => income.monthKey === targetMonthKey)
      .reduce((sum, income) => sum + income.amount, 0);

    return recurringTotal + oneTimeTotal;
  }

  const expenseTotalsByMonth = new Map<string, number>();
  for (const row of expenseMonthRows) {
    expenseTotalsByMonth.set(
      row.monthKey,
      (expenseTotalsByMonth.get(row.monthKey) || 0) + row.amount,
    );
  }

  // Money that leaves through the wealth modules counts as spending too.
  type ModuleId = "baby" | "house" | "gold" | "silver";
  const moduleTotalsByMonth: Record<ModuleId, Map<string, number>> = {
    baby: new Map(),
    house: new Map(),
    gold: new Map(),
    silver: new Map(),
  };
  const addModule = (id: ModuleId, month: string, amount: number) => {
    if (!month || !(amount > 0)) return;
    moduleTotalsByMonth[id].set(month, (moduleTotalsByMonth[id].get(month) || 0) + amount);
  };
  for (const row of houseExpenses) addModule("house", row.monthKey || row.date.slice(0, 7), row.amount);
  for (const row of childExpenseRows) addModule("baby", row.monthKey || row.date.slice(0, 7), row.amount);
  for (const row of supplyPurchaseRows) addModule("baby", row.date.slice(0, 7), row.price);
  for (const row of metalBuyRows) {
    if (row.metalType === "gold" || row.metalType === "silver") {
      addModule(row.metalType, row.date.slice(0, 7), row.totalAmount);
    }
  }
  const moduleIds: ModuleId[] = ["baby", "house", "gold", "silver"];
  const moduleTotalForMonth = (month: string) =>
    moduleIds.reduce((sum, id) => sum + (moduleTotalsByMonth[id].get(month) || 0), 0);
  const totalSpentForMonth = (month: string) =>
    (expenseTotalsByMonth.get(month) || 0) + moduleTotalForMonth(month);

  const incomeTotal = getMonthlyIncomeTotal(key);
  const regularExpenseTotal = expenseTotalsByMonth.get(key) || 0;
  const moduleSpend = {
    baby: moduleTotalsByMonth.baby.get(key) || 0,
    house: moduleTotalsByMonth.house.get(key) || 0,
    gold: moduleTotalsByMonth.gold.get(key) || 0,
    silver: moduleTotalsByMonth.silver.get(key) || 0,
  };
  const expenseTotal = totalSpentForMonth(key);
  const health = computeHealth(incomeTotal, expenseTotal);

  const tileMap = new Map<
    string,
    {
      amount: number;
      items: { id: string; date: string; amount: number; remarks: string; recurring: boolean }[];
    }
  >();
  for (const e of expenses) {
    const bucket = tileMap.get(e.label) || { amount: 0, items: [] };
    bucket.amount += e.amount;
    bucket.items.push({
      id: e.id,
      date: e.date,
      amount: e.amount,
      remarks: e.remarks,
      recurring: e.recurring,
    });
    tileMap.set(e.label, bucket);
  }
  const tiles = [...tileMap.entries()]
    .map(([label, bucket]) => ({
      label,
      amount: bucket.amount,
      share: regularExpenseTotal > 0 ? Math.round((bucket.amount / regularExpenseTotal) * 100) : 0,
      items: bucket.items.sort((a, b) => b.date.localeCompare(a.date)),
    }))
    .sort((a, b) => b.amount - a.amount);

  const todayDate = toDateOnly(new Date());
  const today = toDateKey(todayDate);
  const horizon = new Date();
  horizon.setDate(horizon.getDate() + 45);
  const horizonStr = toDateKey(horizon);

  const renewalCandidates = renewalRows
    .map((e) => {
      const due = e.recurring
        ? nextMonthlyDateFromAnchor(e.renewalDate!, todayDate)
        : e.renewalDate!;
      return { ...e, due };
    })
    .filter((e) => e.due >= today && e.due <= horizonStr)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 20);

  const renewals = renewalCandidates.map((e) => ({
    id: e.id,
    title: e.label,
    amount: e.amount,
    due: e.due,
    daysLeft: daysUntil(e.due) ?? 999,
    remarks: e.remarks,
    recurring: e.recurring,
  }));

  const recurringTiles = renewalRows
    .filter((e) => e.recurring)
    .map((e) => {
      const nextDate = nextMonthlyDateFromAnchor(e.renewalDate!, todayDate);
      return {
        id: e.id,
        title: e.label,
        amount: e.amount,
        date: e.date,
        nextDate,
        daysLeft: daysUntil(nextDate) ?? 999,
        remarks: e.remarks,
        customFields: e.customFields,
      };
    })
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate))
    .slice(0, 12);

  const monthKeys = new Set(expenseMonthRows.map((row) => row.monthKey));
  for (const income of oneTimeIncomes) {
    if (income.monthKey) monthKeys.add(income.monthKey);
  }
  for (const override of recurringOverrides) {
    monthKeys.add(override.monthKey);
  }
  for (const id of moduleIds) {
    for (const month of moduleTotalsByMonth[id].keys()) monthKeys.add(month);
  }
  monthKeys.add(nowMonthKey);
  monthKeys.add(key);

  const financialYearOptions = [...new Set([...monthKeys].map((month) => getFinancialYearStartYear(month)))]
    .sort((a, b) => b - a)
    .map((startYear) => ({
      startYear,
      label: formatFinancialYearLabel(startYear),
    }));

  const parsedFy = Number(fyStartYear || "");
  const selectedFyStartYear =
    Number.isFinite(parsedFy) &&
    financialYearOptions.some((option) => option.startYear === parsedFy)
      ? parsedFy
      : financialYearOptions[0]?.startYear || getFinancialYearStartYear(nowMonthKey);

  const fyMonthKeys = buildFinancialYearMonths(selectedFyStartYear);
  const currentFyStartYear = getFinancialYearStartYear(nowMonthKey);
  const visibleFyMonthKeys =
    selectedFyStartYear === currentFyStartYear
      ? fyMonthKeys.filter((month) => month <= nowMonthKey)
      : fyMonthKeys;

  const fyMonths = visibleFyMonthKeys.map((month) => {
    const monthIncome = getMonthlyIncomeTotal(month);
    const monthExpense = totalSpentForMonth(month);
    const profit = monthIncome - monthExpense;
    return {
      key: month,
      shortLabel: formatMonthShortLabel(month),
      label: formatMonthLabel(month),
      income: monthIncome,
      expense: monthExpense,
      profit,
      status: profit > 0 ? "profit" : profit < 0 ? "loss" : "neutral",
    };
  });

  const fyIncomeTotal = fyMonths.reduce((sum, month) => sum + month.income, 0);
  const fyExpenseTotal = fyMonths.reduce((sum, month) => sum + month.expense, 0);
  const fyProfitTotal = fyIncomeTotal - fyExpenseTotal;
  const monthCount = fyMonths.length || 1;
  const fyAverageMonthlyProfit = fyProfitTotal / monthCount;
  const fyBestMonth = [...fyMonths].sort((a, b) => b.profit - a.profit)[0];
  const fyWorstMonth = [...fyMonths].sort((a, b) => a.profit - b.profit)[0];
  const outflow = buildOutflow(
    expenseMonthRows.filter((row) => visibleFyMonthKeys.includes(row.monthKey)),
    visibleFyMonthKeys,
  );

  const months = [...monthKeys].sort().reverse().map((k) => ({
    key: k,
    label: formatMonthLabel(k),
  }));

  // Calculate house expenses across every property
  const currentMonthHouseExpenses = moduleSpend.house;

  const totalHouseExpenses = houseExpenses.reduce((sum, e) => sum + e.amount, 0);

  const loanInfo = {
    outstanding: 0,
    sanctioned: 0,
    emorOutstanding: 0,
    emorTotal: 0,
    percentagePending: 0,
  };

  for (const houseProfile of houseProfiles) {
    const details = parseHouseDetails(houseProfile.loanDetails);
    loanInfo.outstanding += details.loan.outstandingAmount || 0;
    loanInfo.sanctioned += details.loan.sanctionedAmount || 0;
    loanInfo.emorOutstanding = Math.max(loanInfo.emorOutstanding, details.loan.outstandingEmiMonths || 0);
    loanInfo.emorTotal = Math.max(
      loanInfo.emorTotal,
      details.loan.tenureMonths || details.loan.outstandingEmiMonths || 0,
    );
  }
  loanInfo.percentagePending =
    loanInfo.sanctioned > 0 ? Math.round((loanInfo.outstanding / loanInfo.sanctioned) * 100) : 0;

  return {
    monthKey: key,
    monthLabel: formatMonthLabel(key),
    isCurrent: key === currentMonthKey(),
    incomeTotal,
    expenseTotal,
    regularExpenseTotal,
    moduleSpend,
    health,
    tiles,
    recurringTiles,
    renewals,
    recent: expenses.slice(0, 8),
    months,
    house: {
      currentMonthExpenses: currentMonthHouseExpenses,
      totalExpenses: totalHouseExpenses,
      loanInfo,
    },
    financialYear: {
      selectedStartYear: selectedFyStartYear,
      selectedLabel: formatFinancialYearLabel(selectedFyStartYear),
      options: financialYearOptions,
      totals: {
        income: fyIncomeTotal,
        expense: fyExpenseTotal,
        profit: fyProfitTotal,
        averageMonthlyProfit: fyAverageMonthlyProfit,
        status: fyProfitTotal > 0 ? "profit" : fyProfitTotal < 0 ? "loss" : "neutral",
      },
      bestMonth: fyBestMonth,
      worstMonth: fyWorstMonth,
      months: fyMonths,
    },
    outflow,
  };
}

