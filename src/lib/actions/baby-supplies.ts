"use server";

import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import type { SupplyPurchase, SupplyRow } from "@/lib/baby-supplies";

type Result = { ok: true } | { error: string };

export type SupplyInput = Omit<SupplyRow, "id" | "purchases">;
export type PurchaseInput = Omit<SupplyPurchase, "id">;

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/* -------------------------------------------------------------------- items */

function cleanSupply(input: SupplyInput): SupplyInput | { error: string } {
  const name = text(input?.name, 60);
  if (!name) return { error: "Type the item name." };
  const plannedPrice = input?.plannedPrice == null ? null : Number(input.plannedPrice);
  if (plannedPrice !== null && (!Number.isFinite(plannedPrice) || plannedPrice <= 0 || plannedPrice > 1e7)) {
    return { error: "Enter a usual price above zero, or leave it blank." };
  }
  const plannedDays = input?.plannedDays == null ? null : Math.round(Number(input.plannedDays));
  if (plannedDays !== null && !(plannedDays >= 1 && plannedDays <= 730)) {
    return { error: "Enter how long it lasts in days (1 to 730), or leave it blank." };
  }
  return {
    name,
    plannedPrice: plannedPrice === null ? null : Math.round(plannedPrice * 100) / 100,
    plannedDays,
    active: input?.active !== false,
  };
}

async function nameTaken(userId: string, childId: string, name: string, exceptId?: string) {
  const items = await prisma.childSupply.findMany({ where: { userId, childId }, select: { id: true, name: true } });
  return items.some((i) => i.id !== exceptId && i.name.toLowerCase() === name.toLowerCase());
}

export async function listChildSupplies(childId: string): Promise<SupplyRow[]> {
  const user = await requireUser();
  const rows = await prisma.childSupply.findMany({
    where: { userId: user.id, childId: String(childId) },
    orderBy: { createdAt: "asc" },
    include: { purchases: { orderBy: [{ date: "asc" }, { createdAt: "asc" }] } },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    plannedPrice: r.plannedPrice,
    plannedDays: r.plannedDays,
    active: r.active,
    purchases: r.purchases.map((p) => ({ id: p.id, date: p.date, price: p.price, endDate: p.endDate, note: p.note })),
  }));
}

export async function addChildSupply(childId: string, input: SupplyInput): Promise<Result> {
  const user = await requireUser();
  const data = cleanSupply(input);
  if ("error" in data) return data;
  const child = await prisma.childPlan.findFirst({ where: { id: String(childId), userId: user.id }, select: { id: true } });
  if (!child) return { error: "Child not found." };
  if (await nameTaken(user.id, child.id, data.name)) return { error: `${data.name} is already in the list.` };
  await prisma.childSupply.create({ data: { ...data, userId: user.id, childId: child.id } });
  return { ok: true };
}

export async function updateChildSupply(id: string, input: SupplyInput): Promise<Result> {
  const user = await requireUser();
  const data = cleanSupply(input);
  if ("error" in data) return data;
  const item = await prisma.childSupply.findFirst({ where: { id: String(id), userId: user.id }, select: { id: true, childId: true } });
  if (!item) return { error: "Item not found." };
  if (await nameTaken(user.id, item.childId, data.name, item.id)) return { error: `${data.name} is already in the list.` };
  await prisma.childSupply.update({ where: { id: item.id }, data });
  return { ok: true };
}

export async function deleteChildSupply(id: string): Promise<Result> {
  const user = await requireUser();
  const res = await prisma.childSupply.deleteMany({ where: { id: String(id), userId: user.id } });
  return res.count ? { ok: true } : { error: "Item not found." };
}

/* ---------------------------------------------------------------- purchases */

function cleanPurchase(input: PurchaseInput): PurchaseInput | { error: string } {
  const date = text(input?.date, 10);
  if (!validDate(date)) return { error: "Pick the date you bought it." };
  const price = Number(input?.price);
  if (!Number.isFinite(price) || price <= 0 || price > 1e7) return { error: "Enter the price you paid." };
  const endDate = text(input?.endDate, 10);
  if (endDate && !validDate(endDate)) return { error: "Pick a valid finish date, or leave it blank." };
  if (endDate && endDate < date) return { error: "The finish date can't be before the day you bought it." };
  return { date, price: Math.round(price * 100) / 100, endDate, note: text(input?.note, 300) };
}

export async function addSupplyPurchase(supplyId: string, input: PurchaseInput): Promise<Result> {
  const user = await requireUser();
  const data = cleanPurchase(input);
  if ("error" in data) return data;
  const item = await prisma.childSupply.findFirst({ where: { id: String(supplyId), userId: user.id }, select: { id: true } });
  if (!item) return { error: "Item not found." };
  await prisma.childSupplyPurchase.create({ data: { ...data, userId: user.id, supplyId: item.id } });
  return { ok: true };
}

export async function updateSupplyPurchase(id: string, supplyId: string, input: PurchaseInput): Promise<Result> {
  const user = await requireUser();
  const data = cleanPurchase(input);
  if ("error" in data) return data;
  const item = await prisma.childSupply.findFirst({ where: { id: String(supplyId), userId: user.id }, select: { id: true } });
  if (!item) return { error: "Item not found." };
  const res = await prisma.childSupplyPurchase.updateMany({
    where: { id: String(id), userId: user.id },
    data: { ...data, supplyId: item.id },
  });
  return res.count ? { ok: true } : { error: "Purchase not found." };
}

export async function deleteSupplyPurchase(id: string): Promise<Result> {
  const user = await requireUser();
  const res = await prisma.childSupplyPurchase.deleteMany({ where: { id: String(id), userId: user.id } });
  return res.count ? { ok: true } : { error: "Purchase not found." };
}
