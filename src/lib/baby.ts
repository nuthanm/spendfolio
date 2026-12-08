/**
 * Baby planner: the shape of a child's details and plan (stored as JSON on
 * ChildPlan), their defaults, a sanitiser used on every save, and the pure
 * money maths the dashboard and planners share.
 *
 * Amounts are in rupees. Rates are percentages per year (10 = 10%).
 * "Today's value" means the price if paid now; future values add inflation.
 */

export const NAKSHATRAS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu",
  "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta",
  "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha",
  "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada",
  "Uttara Bhadrapada", "Revati",
] as const;

export const RASHIS = [
  "Mesha (Aries)", "Vrishabha (Taurus)", "Mithuna (Gemini)", "Karka (Cancer)",
  "Simha (Leo)", "Kanya (Virgo)", "Tula (Libra)", "Vrischika (Scorpio)",
  "Dhanu (Sagittarius)", "Makara (Capricorn)", "Kumbha (Aquarius)", "Meena (Pisces)",
] as const;

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export const DELIVERY_TYPES = ["Normal", "C-section", "Assisted"] as const;
export const GENDERS = ["boy", "girl"] as const;

export const CHILD_DOCUMENTS = [
  { id: "birthCertificate", label: "Birth certificate" },
  { id: "aadhaar", label: "Baal Aadhaar" },
  { id: "passport", label: "Passport" },
  { id: "healthCard", label: "Health insurance card" },
  { id: "bankAccount", label: "Minor bank account" },
  { id: "pan", label: "PAN (minor)" },
] as const;

export const EDUCATION_GROUPS = [
  { id: "school", label: "School (Play to 10th)" },
  { id: "senior", label: "Inter / +2" },
  { id: "graduation", label: "Graduation (Degree / B.Tech / BE)" },
  { id: "postgrad", label: "Post-graduation (MS / abroad)" },
  { id: "other", label: "Other (coaching, hobbies)" },
] as const;
export type EducationGroup = (typeof EDUCATION_GROUPS)[number]["id"];

export const POLICY_KINDS = [
  { id: "health", label: "Health" },
  { id: "term", label: "Term life" },
  { id: "accident", label: "Accident" },
  { id: "other", label: "Other" },
] as const;
export type PolicyKind = (typeof POLICY_KINDS)[number]["id"];

export type GrowthEntry = { id: string; date: string; weightKg: number | null; heightCm: number | null };

export type ChildDetails = {
  name: string;
  gender: string;
  dob: string;
  birthTime: string;
  nakshatra: string;
  nakshatraPada: string;
  rashi: string;
  lagna: string;
  gotra: string;
  bloodGroup: string;
  birthWeightKg: number | null;
  birthLengthCm: number | null;
  headCircumferenceCm: number | null;
  deliveryType: string;
  placeOfBirth: string;
  hospitalName: string;
  hospitalLocation: string;
  doctorName: string;
  paediatricianName: string;
  paediatricianPhone: string;
  allergies: string;
  medicalNotes: string;
  birthCertificateNo: string;
  documents: string[];
  growth: GrowthEntry[];
};

export type EducationStage = {
  id: string;
  group: EducationGroup;
  label: string;
  startAge: number;
  years: number;
  minPerYear: number;
  maxPerYear: number;
  saved: number;
  ready: boolean;
  note: string;
};

export type CostBasis = "min" | "avg" | "max";

export type Policy = {
  id: string;
  kind: PolicyKind;
  insurer: string;
  policyNo: string;
  lifeCovered: string;
  cover: number;
  annualPremium: number;
  renewalDate: string;
  nominee: string;
  note: string;
};

export type LifeGoal = {
  id: string;
  label: string;
  targetToday: number;
  atAge: number;
  inflationPct: number;
  returnPct: number;
  saved: number;
  ready: boolean;
  note: string;
};

export type Vaccine = { id: string; label: string; ageDays: number; doneOn: string };

export type ChildPlanData = {
  education: {
    inflationPct: number;
    returnPct: number;
    basis: CostBasis;
    stages: EducationStage[];
  };
  protection: {
    healthTargetToday: number;
    healthInflationPct: number;
    termTargetToday: number;
    termInflationPct: number;
    horizonYears: number;
    policies: Policy[];
  };
  goals: LifeGoal[];
  retirement: {
    monthlyToday: number;
    yearsFromNow: number;
    inflationPct: number;
    yearsInRetirement: number;
    preReturnPct: number;
    postReturnPct: number;
    saved: number;
  };
  vaccines: Vaccine[];
};

export function newId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

/* ------------------------------------------------------------------ defaults */

export function defaultChildDetails(name = ""): ChildDetails {
  return {
    name,
    gender: "",
    dob: "",
    birthTime: "",
    nakshatra: "",
    nakshatraPada: "",
    rashi: "",
    lagna: "",
    gotra: "",
    bloodGroup: "",
    birthWeightKg: null,
    birthLengthCm: null,
    headCircumferenceCm: null,
    deliveryType: "",
    placeOfBirth: "",
    hospitalName: "",
    hospitalLocation: "",
    doctorName: "",
    paediatricianName: "",
    paediatricianPhone: "",
    allergies: "",
    medicalNotes: "",
    birthCertificateNo: "",
    documents: [],
    growth: [],
  };
}

type StageSeed = [EducationGroup, string, number, number, number, number];

/** Typical private-school fees per year in today's rupees; edit to your city and school. */
const STAGE_SEEDS: StageSeed[] = [
  ["school", "Play school", 3, 1, 40000, 120000],
  ["school", "LKG", 4, 1, 50000, 150000],
  ["school", "UKG", 5, 1, 50000, 150000],
  ["school", "Class 1", 6, 1, 60000, 200000],
  ["school", "Class 2", 7, 1, 60000, 200000],
  ["school", "Class 3", 8, 1, 65000, 210000],
  ["school", "Class 4", 9, 1, 65000, 210000],
  ["school", "Class 5", 10, 1, 70000, 220000],
  ["school", "Class 6", 11, 1, 75000, 250000],
  ["school", "Class 7", 12, 1, 75000, 250000],
  ["school", "Class 8", 13, 1, 80000, 260000],
  ["school", "Class 9", 14, 1, 90000, 300000],
  ["school", "Class 10", 15, 1, 90000, 300000],
  ["senior", "Inter / +2 (with coaching)", 16, 2, 150000, 400000],
  ["graduation", "B.Tech / BE", 18, 4, 250000, 600000],
  ["postgrad", "MS abroad", 22, 2, 2000000, 4000000],
];

export function defaultEducationStages(): EducationStage[] {
  return STAGE_SEEDS.map(([group, label, startAge, years, minPerYear, maxPerYear]) => ({
    id: newId(),
    group,
    label,
    startAge,
    years,
    minPerYear,
    maxPerYear,
    saved: 0,
    ready: false,
    note: "",
  }));
}

/** IAP-style visit schedule, simplified. Confirm every dose with the paediatrician. */
const VACCINE_SEEDS: [string, number][] = [
  ["Birth: BCG, OPV-0, Hep B", 0],
  ["6 weeks: DTP, IPV, Hib, Hep B, Rotavirus, PCV (dose 1)", 42],
  ["10 weeks: DTP, IPV, Hib, Hep B, Rotavirus, PCV (dose 2)", 70],
  ["14 weeks: DTP, IPV, Hib, Hep B, Rotavirus, PCV (dose 3)", 98],
  ["6 months: Influenza (dose 1)", 182],
  ["7 months: Influenza (dose 2)", 213],
  ["9 months: MMR-1, Typhoid conjugate", 274],
  ["12 months: Hepatitis A-1", 365],
  ["15 months: MMR-2, Varicella-1, PCV booster", 456],
  ["16–18 months: DTP, IPV, Hib boosters", 487],
  ["18 months: Hepatitis A-2, Varicella-2", 548],
  ["Every year: Influenza (till 5 years)", 730],
  ["4–6 years: DTP booster-2, IPV, MMR-3", 1461],
  ["10–12 years: Tdap, HPV", 3653],
];

export function defaultVaccines(): Vaccine[] {
  return VACCINE_SEEDS.map(([label, ageDays]) => ({ id: newId(), label, ageDays, doneOn: "" }));
}

export function defaultChildPlan(): ChildPlanData {
  return {
    education: { inflationPct: 10, returnPct: 12, basis: "avg", stages: defaultEducationStages() },
    protection: {
      healthTargetToday: 5000000,
      healthInflationPct: 12,
      termTargetToday: 50000000,
      termInflationPct: 6,
      horizonYears: 20,
      policies: [],
    },
    goals: [
      {
        id: newId(),
        label: "Marriage",
        targetToday: 10000000,
        atAge: 27,
        inflationPct: 6,
        returnPct: 12,
        saved: 0,
        ready: false,
        note: "",
      },
    ],
    retirement: {
      monthlyToday: 100000,
      yearsFromNow: 40,
      inflationPct: 6,
      yearsInRetirement: 25,
      preReturnPct: 12,
      postReturnPct: 7,
      saved: 0,
    },
    vaccines: defaultVaccines(),
  };
}

/* ---------------------------------------------------------------- sanitising */

function str(value: unknown, max = 200): string {
  return typeof value === "string" ? value.slice(0, max).trim() : "";
}

function num(value: unknown, fallback: number, min = 0, max = 1e12): number {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function numOrNull(value: unknown, max = 1000): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
}

function isoDate(value: unknown): string {
  const s = str(value, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function list(value: unknown, max: number): unknown[] {
  return Array.isArray(value) ? value.slice(0, max) : [];
}

function obj(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

const GROUP_IDS = EDUCATION_GROUPS.map((g) => g.id);
const POLICY_IDS = POLICY_KINDS.map((k) => k.id);
const DOC_IDS: string[] = CHILD_DOCUMENTS.map((d) => d.id);

export function sanitizeChildDetails(input: unknown): ChildDetails {
  const raw = obj(input);
  const base = defaultChildDetails();
  return {
    ...base,
    name: str(raw.name, 80),
    gender: oneOf(raw.gender, ["", ...GENDERS], ""),
    dob: isoDate(raw.dob),
    birthTime: /^\d{2}:\d{2}$/.test(str(raw.birthTime, 5)) ? str(raw.birthTime, 5) : "",
    nakshatra: oneOf(raw.nakshatra, ["", ...NAKSHATRAS], ""),
    nakshatraPada: oneOf(raw.nakshatraPada, ["", "1", "2", "3", "4"], ""),
    rashi: oneOf(raw.rashi, ["", ...RASHIS], ""),
    lagna: oneOf(raw.lagna, ["", ...RASHIS], ""),
    gotra: str(raw.gotra, 80),
    bloodGroup: oneOf(raw.bloodGroup, ["", ...BLOOD_GROUPS], ""),
    birthWeightKg: numOrNull(raw.birthWeightKg, 10),
    birthLengthCm: numOrNull(raw.birthLengthCm, 80),
    headCircumferenceCm: numOrNull(raw.headCircumferenceCm, 60),
    deliveryType: oneOf(raw.deliveryType, ["", ...DELIVERY_TYPES], ""),
    placeOfBirth: str(raw.placeOfBirth, 120),
    hospitalName: str(raw.hospitalName, 120),
    hospitalLocation: str(raw.hospitalLocation, 200),
    doctorName: str(raw.doctorName, 80),
    paediatricianName: str(raw.paediatricianName, 80),
    paediatricianPhone: str(raw.paediatricianPhone, 20),
    allergies: str(raw.allergies, 500),
    medicalNotes: str(raw.medicalNotes, 1000),
    birthCertificateNo: str(raw.birthCertificateNo, 60),
    documents: list(raw.documents, 20).filter((d): d is string => typeof d === "string" && DOC_IDS.includes(d)),
    growth: list(raw.growth, 200)
      .map((g) => {
        const row = obj(g);
        return {
          id: str(row.id, 40) || newId(),
          date: isoDate(row.date),
          weightKg: numOrNull(row.weightKg, 200),
          heightCm: numOrNull(row.heightCm, 250),
        };
      })
      .filter((g) => g.date && (g.weightKg !== null || g.heightCm !== null))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export function sanitizeChildPlan(input: unknown): ChildPlanData {
  const raw = obj(input);
  const d = defaultChildPlan();
  const edu = obj(raw.education);
  const prot = obj(raw.protection);
  const ret = obj(raw.retirement);

  return {
    education: {
      inflationPct: num(edu.inflationPct, d.education.inflationPct, 0, 30),
      returnPct: num(edu.returnPct, d.education.returnPct, 0, 30),
      basis: oneOf(edu.basis, ["min", "avg", "max"] as const, "avg"),
      stages: Array.isArray(edu.stages)
        ? list(edu.stages, 60).map((s) => {
            const row = obj(s);
            const minPerYear = num(row.minPerYear, 0);
            return {
              id: str(row.id, 40) || newId(),
              group: oneOf(row.group, GROUP_IDS, "other"),
              label: str(row.label, 80) || "Untitled",
              startAge: num(row.startAge, 0, 0, 60),
              years: Math.round(num(row.years, 1, 1, 10)),
              minPerYear,
              maxPerYear: Math.max(minPerYear, num(row.maxPerYear, minPerYear)),
              saved: num(row.saved, 0),
              ready: row.ready === true,
              note: str(row.note, 300),
            };
          })
        : d.education.stages,
    },
    protection: {
      healthTargetToday: num(prot.healthTargetToday, d.protection.healthTargetToday),
      healthInflationPct: num(prot.healthInflationPct, d.protection.healthInflationPct, 0, 30),
      termTargetToday: num(prot.termTargetToday, d.protection.termTargetToday),
      termInflationPct: num(prot.termInflationPct, d.protection.termInflationPct, 0, 30),
      horizonYears: Math.round(num(prot.horizonYears, d.protection.horizonYears, 1, 60)),
      policies: list(prot.policies, 40).map((p) => {
        const row = obj(p);
        return {
          id: str(row.id, 40) || newId(),
          kind: oneOf(row.kind, POLICY_IDS, "other"),
          insurer: str(row.insurer, 80),
          policyNo: str(row.policyNo, 60),
          lifeCovered: str(row.lifeCovered, 80),
          cover: num(row.cover, 0),
          annualPremium: num(row.annualPremium, 0),
          renewalDate: isoDate(row.renewalDate),
          nominee: str(row.nominee, 80),
          note: str(row.note, 300),
        };
      }),
    },
    goals: Array.isArray(raw.goals)
      ? list(raw.goals, 30).map((g) => {
          const row = obj(g);
          return {
            id: str(row.id, 40) || newId(),
            label: str(row.label, 80) || "Goal",
            targetToday: num(row.targetToday, 0),
            atAge: num(row.atAge, 18, 0, 100),
            inflationPct: num(row.inflationPct, 6, 0, 30),
            returnPct: num(row.returnPct, 12, 0, 30),
            saved: num(row.saved, 0),
            ready: row.ready === true,
            note: str(row.note, 300),
          };
        })
      : d.goals,
    retirement: {
      monthlyToday: num(ret.monthlyToday, d.retirement.monthlyToday),
      yearsFromNow: Math.round(num(ret.yearsFromNow, d.retirement.yearsFromNow, 1, 80)),
      inflationPct: num(ret.inflationPct, d.retirement.inflationPct, 0, 30),
      yearsInRetirement: Math.round(num(ret.yearsInRetirement, d.retirement.yearsInRetirement, 1, 60)),
      preReturnPct: num(ret.preReturnPct, d.retirement.preReturnPct, 0, 30),
      postReturnPct: num(ret.postReturnPct, d.retirement.postReturnPct, 0, 30),
      saved: num(ret.saved, 0),
    },
    vaccines: Array.isArray(raw.vaccines)
      ? list(raw.vaccines, 60)
          .map((v) => {
            const row = obj(v);
            return {
              id: str(row.id, 40) || newId(),
              label: str(row.label, 160) || "Vaccine",
              ageDays: Math.round(num(row.ageDays, 0, 0, 7000)),
              doneOn: isoDate(row.doneOn),
            };
          })
          .sort((a, b) => a.ageDays - b.ageDays)
      : d.vaccines,
  };
}

export function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

/* ---------------------------------------------------------------------- age */

const DAY_MS = 86400000;

function parseLocalDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Age in fractional years. 0 when the date of birth is not set; negative before birth. */
export function ageInYears(dob: string, now = new Date()): number {
  if (!dob) return 0;
  // Whole days only, so the server render and the browser agree on every figure.
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((today.getTime() - parseLocalDate(dob).getTime()) / DAY_MS);
  return days / 365.2425;
}

export function formatAge(dob: string, now = new Date()): string {
  if (!dob) return "Date of birth not set";
  const birth = parseLocalDate(dob);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (birth > today) {
    const days = Math.round((birth.getTime() - today.getTime()) / DAY_MS);
    return `Due in ${days} day${days === 1 ? "" : "s"}`;
  }
  let months = (today.getFullYear() - birth.getFullYear()) * 12 + (today.getMonth() - birth.getMonth());
  if (today.getDate() < birth.getDate()) months -= 1;
  if (months < 1) {
    const days = Math.round((today.getTime() - birth.getTime()) / DAY_MS);
    return `${days} day${days === 1 ? "" : "s"} old`;
  }
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${rest} month${rest === 1 ? "" : "s"} old`;
  return `${years} yr${years === 1 ? "" : "s"}${rest ? ` ${rest} mo` : ""} old`;
}

export function addDays(iso: string, days: number) {
  const date = parseLocalDate(iso);
  date.setDate(date.getDate() + days);
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Calendar year the child reaches an age, or null without a date of birth. */
export function yearAtAge(dob: string, age: number): number | null {
  if (!dob) return null;
  return parseLocalDate(dob).getFullYear() + Math.floor(age);
}

/* -------------------------------------------------------------------- money */

export function inflate(amountToday: number, pct: number, years: number) {
  return amountToday * Math.pow(1 + pct / 100, Math.max(0, years));
}

/** Monthly SIP (invested at month end) that grows to `target` in `years` at `returnPct`. */
export function monthlySip(target: number, returnPct: number, years: number) {
  if (target <= 0) return 0;
  const months = Math.round(years * 12);
  if (months <= 0) return target;
  const r = returnPct / 100 / 12;
  if (r === 0) return target / months;
  return (target * r) / (Math.pow(1 + r, months) - 1);
}

/** Lump sum needed today to reach `target` in `years` at `returnPct`. */
export function lumpSumToday(target: number, returnPct: number, years: number) {
  if (target <= 0) return 0;
  return target / Math.pow(1 + returnPct / 100, Math.max(0, years));
}

export type GoalStatus = "free" | "on-track" | "building" | "running" | "done";

export type StageResult = {
  stage: EducationStage;
  yearsToStart: number;
  required: number;
  requiredMin: number;
  requiredMax: number;
  saved: number;
  pct: number;
  gap: number;
  monthly: number;
  status: GoalStatus;
};

function stageCost(perYear: number, stage: EducationStage, age: number, inflationPct: number) {
  let total = 0;
  for (let k = 0; k < stage.years; k += 1) total += inflate(perYear, inflationPct, stage.startAge + k - age);
  return total;
}

function basisPerYear(stage: EducationStage, basis: CostBasis) {
  if (basis === "min") return stage.minPerYear;
  if (basis === "max") return stage.maxPerYear;
  return (stage.minPerYear + stage.maxPerYear) / 2;
}

export function analyseStage(
  stage: EducationStage,
  settings: ChildPlanData["education"],
  age: number,
): StageResult {
  const yearsToStart = stage.startAge - age;
  const required = stageCost(basisPerYear(stage, settings.basis), stage, age, settings.inflationPct);
  const requiredMin = stageCost(stage.minPerYear, stage, age, settings.inflationPct);
  const requiredMax = stageCost(stage.maxPerYear, stage, age, settings.inflationPct);
  const finished = stage.startAge + stage.years <= age;
  const running = !finished && yearsToStart <= 0;
  const saved = stage.ready ? Math.max(stage.saved, required) : stage.saved;
  // Money already set aside keeps earning until the class starts.
  const savedLater = saved * Math.pow(1 + settings.returnPct / 100, Math.max(0, yearsToStart));
  const gap = Math.max(0, required - savedLater);
  const free = stage.ready || gap <= 0;
  const monthly = free || finished ? 0 : monthlySip(gap, settings.returnPct, Math.max(0, yearsToStart));
  const status: GoalStatus = finished
    ? "done"
    : free
      ? "free"
      : running
        ? "running"
        : saved > 0
          ? "on-track"
          : "building";
  return {
    stage,
    yearsToStart,
    required,
    requiredMin,
    requiredMax,
    saved,
    pct: required > 0 ? Math.min(100, (saved / required) * 100) : 100,
    gap: Math.max(0, required - saved),
    monthly,
    status,
  };
}

export type GoalResult = {
  goal: LifeGoal;
  yearsLeft: number;
  required: number;
  saved: number;
  pct: number;
  gap: number;
  monthly: number;
  lumpSum: number;
  status: GoalStatus;
};

export function analyseGoal(goal: LifeGoal, age: number): GoalResult {
  const yearsLeft = goal.atAge - age;
  const required = inflate(goal.targetToday, goal.inflationPct, yearsLeft);
  const saved = goal.ready ? Math.max(goal.saved, required) : goal.saved;
  const savedLater = saved * Math.pow(1 + goal.returnPct / 100, Math.max(0, yearsLeft));
  const gapLater = Math.max(0, required - savedLater);
  const free = goal.ready || gapLater <= 0;
  return {
    goal,
    yearsLeft,
    required,
    saved,
    pct: required > 0 ? Math.min(100, (saved / required) * 100) : 100,
    gap: Math.max(0, required - saved),
    monthly: free ? 0 : monthlySip(gapLater, goal.returnPct, Math.max(0, yearsLeft)),
    lumpSum: free ? 0 : lumpSumToday(gapLater, goal.returnPct, yearsLeft),
    status: free ? "free" : yearsLeft <= 0 ? "running" : saved > 0 ? "on-track" : "building",
  };
}

export type RetirementResult = {
  monthlyThen: number;
  corpus: number;
  saved: number;
  pct: number;
  gap: number;
  monthly: number;
  lumpSum: number;
  status: GoalStatus;
};

export function analyseRetirement(r: ChildPlanData["retirement"]): RetirementResult {
  const monthlyThen = inflate(r.monthlyToday, r.inflationPct, r.yearsFromNow);
  const annual = monthlyThen * 12;
  const ret = r.postReturnPct / 100;
  const inf = r.inflationPct / 100;
  const n = r.yearsInRetirement;
  // Corpus that pays an inflation-rising yearly expense, drawn at the start of each year.
  const corpus =
    Math.abs(ret - inf) < 1e-9
      ? annual * n
      : ((annual * (1 - Math.pow((1 + inf) / (1 + ret), n))) / (ret - inf)) * (1 + ret);
  const savedLater = r.saved * Math.pow(1 + r.preReturnPct / 100, r.yearsFromNow);
  const gapLater = Math.max(0, corpus - savedLater);
  return {
    monthlyThen,
    corpus,
    saved: r.saved,
    pct: corpus > 0 ? Math.min(100, (r.saved / corpus) * 100) : 100,
    gap: Math.max(0, corpus - r.saved),
    monthly: monthlySip(gapLater, r.preReturnPct, r.yearsFromNow),
    lumpSum: lumpSumToday(gapLater, r.preReturnPct, r.yearsFromNow),
    status: gapLater <= 0 ? "free" : r.saved > 0 ? "on-track" : "building",
  };
}

export type ProtectionResult = {
  healthCover: number;
  termCover: number;
  healthPct: number;
  termPct: number;
  healthFuture: number;
  termFuture: number;
  annualPremium: number;
  nextRenewal: Policy | null;
};

export function analyseProtection(p: ChildPlanData["protection"], today: string): ProtectionResult {
  const sumKind = (kind: PolicyKind) => p.policies.filter((x) => x.kind === kind).reduce((t, x) => t + x.cover, 0);
  const healthCover = sumKind("health");
  const termCover = sumKind("term");
  const upcoming = p.policies
    .filter((x) => x.renewalDate && x.renewalDate >= today)
    .sort((a, b) => a.renewalDate.localeCompare(b.renewalDate));
  return {
    healthCover,
    termCover,
    healthPct: p.healthTargetToday > 0 ? Math.min(100, (healthCover / p.healthTargetToday) * 100) : 100,
    termPct: p.termTargetToday > 0 ? Math.min(100, (termCover / p.termTargetToday) * 100) : 100,
    healthFuture: inflate(p.healthTargetToday, p.healthInflationPct, p.horizonYears),
    termFuture: inflate(p.termTargetToday, p.termInflationPct, p.horizonYears),
    annualPremium: p.policies.reduce((t, x) => t + x.annualPremium, 0),
    nextRenewal: upcoming[0] ?? null,
  };
}

export const STATUS_LABEL: Record<GoalStatus, string> = {
  free: "Freedom — fully funded",
  "on-track": "Saving",
  building: "Not started",
  running: "In progress now",
  done: "Completed",
};

/** Compact Indian notation: ₹1.25 Cr, ₹48.6 L, ₹75k. */
export function compactINR(amount: number) {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(abs >= 1e9 ? 0 : 2)} Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(abs >= 1e6 ? 1 : 2)} L`;
  if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(abs >= 1e4 ? 0 : 1)}k`;
  return `${sign}₹${Math.round(abs)}`;
}

/* ----------------------------------------------------------------- expenses */

/** One spend each; pick "Other" to type your own category. */
export const BABY_EXPENSE_CATEGORIES = [
  "Diapers",
  "Wipes",
  "Milk",
  "Formula",
  "Baby food",
  "Snacks",
  "Clothes",
  "Shoes",
  "Doctor",
  "Hospital",
  "Medicines",
  "Vaccines",
  "Bath products",
  "Skin care",
  "Feeding bottles",
  "Baby gear",
  "Toys",
  "Books",
  "Daycare",
  "Nanny",
  "School fees",
  "Classes",
  "Activities",
  "Insurance premium",
  "Functions",
  "Gifts",
  "Travel",
  "Other",
] as const;

export const OTHER_CATEGORY = "Other";

export function isPresetCategory(value: string) {
  return (BABY_EXPENSE_CATEGORIES as readonly string[]).includes(value);
}

export type ChildExpenseRow = {
  id: string;
  date: string;
  monthKey: string;
  category: string;
  amount: number;
  note: string;
};

export type CategoryTotal = { category: string; amount: number };

export function totalsByCategory(rows: ChildExpenseRow[]): CategoryTotal[] {
  const map = new Map<string, number>();
  for (const r of rows) map.set(r.category, (map.get(r.category) ?? 0) + r.amount);
  return [...map.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
}

export function totalsByMonth(rows: ChildExpenseRow[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const r of rows) map.set(r.monthKey, (map.get(r.monthKey) ?? 0) + r.amount);
  return map;
}

/** The last `count` month keys ending at `endKey`, oldest first. */
export function monthRange(endKey: string, count: number): string[] {
  const [y, m] = endKey.split("-").map(Number);
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(y, m - 1 - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

/**
 * Colour slot per category, fixed by all-time spend so a category keeps its
 * colour when you change month. Six slots; the rest share the neutral "Other".
 */
export function categoryColorMap(rows: ChildExpenseRow[]): Map<string, string> {
  const map = new Map<string, string>();
  totalsByCategory(rows)
    .slice(0, 6)
    .forEach((t, i) => map.set(t.category, `var(--cat-${i + 1})`));
  return map;
}

export const OTHER_COLOR = "var(--chart-9)";
