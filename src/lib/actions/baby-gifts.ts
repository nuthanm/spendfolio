"use server";

import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { isMonthKey } from "@/lib/dates";
import {
  CASH_KIND,
  METAL_KINDS,
  sanitizeInvestmentData,
  type ChildGiftRow,
  type ChildInvestmentRow,
  type InvestmentData,
} from "@/lib/baby-gifts";

type Result = { ok: true } | { error: string };

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const validDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && isMonthKey(d.slice(0, 7));

async function ownsChild(userId: string, childId: string) {
  const child = await prisma.childPlan.findFirst({ where: { id: String(childId), userId }, select: { id: true } });
  return Boolean(child);
}

/* -------------------------------------------------------------------- gifts */

export type GiftInput = Omit<ChildGiftRow, "id">;

function cleanGift(input: GiftInput): GiftInput | { error: string } {
  const date = text(input?.date, 10);
  if (!validDate(date)) return { error: "Pick a valid date." };
  const event = text(input?.event, 60);
  if (!event) return { error: "Pick the event or occasion." };
  const kind = text(input?.kind, 60);
  if (!kind) return { error: "Pick the type of gift." };
  const amount = Number(input?.amount ?? 0);
  if (!Number.isFinite(amount) || amount < 0 || amount > 1e9) return { error: "Enter a valid amount." };
  const cash = kind === CASH_KIND;
  if (cash && amount <= 0) return { error: "Enter the cash amount." };
  const item = cash ? "" : text(input?.item, 120);
  if (!cash && !item) return { error: "Say what the gift was, e.g. Gold chain." };
  const w = input?.weightGrams === null || input?.weightGrams === undefined ? null : Number(input.weightGrams);
  const weightGrams = METAL_KINDS.includes(kind) && w !== null && Number.isFinite(w) && w > 0 && w < 1e5 ? Math.round(w * 1000) / 1000 : null;
  return {
    date,
    event,
    kind,
    giver: text(input?.giver, 80),
    relation: text(input?.relation, 60),
    amount: Math.round(amount * 100) / 100,
    item,
    weightGrams,
    note: text(input?.note, 300),
  };
}

export async function listChildGifts(childId: string): Promise<ChildGiftRow[]> {
  const user = await requireUser();
  const rows = await prisma.childGift.findMany({
    where: { userId: user.id, childId: String(childId) },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    event: r.event,
    kind: r.kind,
    giver: r.giver,
    relation: r.relation,
    amount: r.amount,
    item: r.item,
    weightGrams: r.weightGrams,
    note: r.note,
  }));
}

export async function addChildGift(childId: string, input: GiftInput): Promise<Result> {
  const user = await requireUser();
  const data = cleanGift(input);
  if ("error" in data) return data;
  if (!(await ownsChild(user.id, childId))) return { error: "Child not found." };
  await prisma.childGift.create({ data: { ...data, userId: user.id, childId: String(childId) } });
  return { ok: true };
}

export async function updateChildGift(id: string, input: GiftInput): Promise<Result> {
  const user = await requireUser();
  const data = cleanGift(input);
  if ("error" in data) return data;
  const res = await prisma.childGift.updateMany({ where: { id: String(id), userId: user.id }, data });
  return res.count ? { ok: true } : { error: "Gift not found." };
}

export async function deleteChildGift(id: string): Promise<Result> {
  const user = await requireUser();
  const res = await prisma.childGift.deleteMany({ where: { id: String(id), userId: user.id } });
  return res.count ? { ok: true } : { error: "Gift not found." };
}

/* -------------------------------------------------------------- investments */

export type InvestmentInput = Omit<ChildInvestmentRow, "id">;

function cleanInvestment(input: InvestmentInput): (Omit<InvestmentInput, "data"> & { data: InvestmentData }) | { error: string } {
  const startDate = text(input?.startDate, 10);
  if (!validDate(startDate)) return { error: "Pick the date it was invested." };
  const amount = Number(input?.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e10) return { error: "Enter the amount invested." };
  const instrument = text(input?.instrument, 60);
  if (!instrument) return { error: "Pick where it is invested." };
  return {
    event: text(input?.event, 60),
    instrument,
    institution: text(input?.institution, 80),
    mode: input?.mode === "flexible" ? "flexible" : "fixed",
    startDate,
    amount: Math.round(amount * 100) / 100,
    closed: input?.closed === true,
    note: text(input?.note, 300),
    data: sanitizeInvestmentData(input?.data),
  };
}

function parseData(raw: string): InvestmentData {
  try {
    return sanitizeInvestmentData(JSON.parse(raw));
  } catch {
    return sanitizeInvestmentData({});
  }
}

export async function listChildInvestments(childId: string): Promise<ChildInvestmentRow[]> {
  const user = await requireUser();
  const rows = await prisma.childGiftInvestment.findMany({
    where: { userId: user.id, childId: String(childId) },
    orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
  });
  return rows.map((r) => ({
    id: r.id,
    event: r.event,
    instrument: r.instrument,
    institution: r.institution,
    mode: r.mode === "flexible" ? "flexible" : "fixed",
    startDate: r.startDate,
    amount: r.amount,
    closed: r.closed,
    note: r.note,
    data: parseData(r.data),
  }));
}

export async function addChildInvestment(childId: string, input: InvestmentInput): Promise<Result> {
  const user = await requireUser();
  const clean = cleanInvestment(input);
  if ("error" in clean) return clean;
  if (!(await ownsChild(user.id, childId))) return { error: "Child not found." };
  await prisma.childGiftInvestment.create({
    data: { ...clean, data: JSON.stringify(clean.data), userId: user.id, childId: String(childId) },
  });
  return { ok: true };
}

export async function updateChildInvestment(id: string, input: InvestmentInput): Promise<Result> {
  const user = await requireUser();
  const clean = cleanInvestment(input);
  if ("error" in clean) return clean;
  const res = await prisma.childGiftInvestment.updateMany({
    where: { id: String(id), userId: user.id },
    data: { ...clean, data: JSON.stringify(clean.data) },
  });
  return res.count ? { ok: true } : { error: "Investment not found." };
}

export async function deleteChildInvestment(id: string): Promise<Result> {
  const user = await requireUser();
  const res = await prisma.childGiftInvestment.deleteMany({ where: { id: String(id), userId: user.id } });
  return res.count ? { ok: true } : { error: "Investment not found." };
}
