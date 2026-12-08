"use server";

import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { isMonthKey } from "@/lib/dates";
import type { ChildExpenseRow } from "@/lib/baby";

type Result = { ok: true } | { error: string };

export type ExpenseInput = { date: string; category: string; amount: number; note: string };

function clean(input: ExpenseInput): ExpenseInput | { error: string } {
  const date = String(input?.date ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isMonthKey(date.slice(0, 7))) return { error: "Pick a valid date." };
  const amount = Number(input?.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e9) return { error: "Enter an amount above zero." };
  const category = String(input?.category ?? "").trim().slice(0, 60);
  if (!category) return { error: "Pick a category." };
  return { date, category, amount: Math.round(amount * 100) / 100, note: String(input?.note ?? "").trim().slice(0, 300) };
}

async function ownsChild(userId: string, childId: string) {
  const child = await prisma.childPlan.findFirst({ where: { id: String(childId), userId }, select: { id: true } });
  return Boolean(child);
}

export async function listChildExpenses(childId: string): Promise<ChildExpenseRow[]> {
  const user = await requireUser();
  const rows = await prisma.childExpense.findMany({
    where: { userId: user.id, childId: String(childId) },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  return rows.map((r) => ({ id: r.id, date: r.date, monthKey: r.monthKey, category: r.category, amount: r.amount, note: r.note }));
}

export async function addChildExpense(childId: string, input: ExpenseInput): Promise<Result> {
  const user = await requireUser();
  const data = clean(input);
  if ("error" in data) return data;
  if (!(await ownsChild(user.id, childId))) return { error: "Child not found." };
  await prisma.childExpense.create({
    data: { ...data, monthKey: data.date.slice(0, 7), userId: user.id, childId: String(childId) },
  });
  return { ok: true };
}

export async function updateChildExpense(id: string, input: ExpenseInput): Promise<Result> {
  const user = await requireUser();
  const data = clean(input);
  if ("error" in data) return data;
  const res = await prisma.childExpense.updateMany({
    where: { id: String(id), userId: user.id },
    data: { ...data, monthKey: data.date.slice(0, 7) },
  });
  return res.count ? { ok: true } : { error: "Entry not found." };
}

export async function deleteChildExpense(id: string): Promise<Result> {
  const user = await requireUser();
  const res = await prisma.childExpense.deleteMany({ where: { id: String(id), userId: user.id } });
  return res.count ? { ok: true } : { error: "Entry not found." };
}
