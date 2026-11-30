export function monthKeyFromDate(dateStr: string) {
  return dateStr.slice(0, 7);
}

export function currentMonthKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/** Today's date as YYYY-MM-DD in the user's local time zone (not UTC). */
export function todayIsoDate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Today if it falls in the month, otherwise the 1st of that month. */
export function defaultDateForMonth(monthKey: string) {
  const today = todayIsoDate();
  return today.startsWith(monthKey) ? today : `${monthKey}-01`;
}

export function formatMonthLabel(monthKey: string) {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

export function isMonthKey(value: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function getFinancialYearStartYear(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  return month >= 4 ? year : year - 1;
}

export function buildFinancialYearMonths(startYear: number) {
  const months: string[] = [];
  for (let offset = 0; offset < 12; offset++) {
    const monthIndex = 3 + offset; // Apr is month index 3
    const year = startYear + Math.floor(monthIndex / 12);
    const month = (monthIndex % 12) + 1;
    months.push(`${year}-${String(month).padStart(2, "0")}`);
  }
  return months;
}

export function formatFinancialYearLabel(startYear: number) {
  const endYearShort = String((startYear + 1) % 100).padStart(2, "0");
  return `FY ${startYear}-${endYearShort}`;
}

export function formatMonthShortLabel(monthKey: string) {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-IN", { month: "short" });
}

/** "29 Nov" for this year, "29 Nov 2025" otherwise. Falls back to the raw value. */
export function formatShortDate(value: string | null | undefined, today = new Date()) {
  if (!value) return "";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  const sameYear = date.getFullYear() === today.getFullYear();
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}
