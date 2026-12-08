"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  defaultChildDetails,
  defaultChildPlan,
  parseJson,
  sanitizeChildDetails,
  sanitizeChildPlan,
  type ChildDetails,
  type ChildPlanData,
} from "@/lib/baby";

export type ChildSummary = { id: string; name: string };

export type BabyData = {
  children: ChildSummary[];
  child: { id: string; details: ChildDetails; plan: ChildPlanData };
};

type Result = { ok: true; id?: string } | { error: string };

const MAX_PAYLOAD = 200_000;

function displayName(details: ChildDetails, fallback: string) {
  return details.name || fallback || "Baby";
}

/** Loads one child's plan, creating a first child when the user has none yet. */
export async function getBabyData(childId?: string): Promise<BabyData> {
  const user = await requireUser();
  let rows = await prisma.childPlan.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
  });
  if (rows.length === 0) {
    const created = await prisma.childPlan.create({
      data: {
        userId: user.id,
        name: "Baby",
        details: JSON.stringify(defaultChildDetails()),
        plan: JSON.stringify(defaultChildPlan()),
      },
    });
    rows = [created];
  }
  const row = rows.find((r) => r.id === childId) ?? rows[0];
  return {
    children: rows.map((r) => ({ id: r.id, name: r.name })),
    child: {
      id: row.id,
      details: sanitizeChildDetails(parseJson(row.details)),
      plan: sanitizeChildPlan(parseJson(row.plan)),
    },
  };
}

export async function createChild(name: string): Promise<Result> {
  const user = await requireUser();
  const count = await prisma.childPlan.count({ where: { userId: user.id } });
  if (count >= 10) return { error: "You can plan for up to 10 children." };
  const clean = String(name ?? "").trim().slice(0, 80) || "Baby";
  const created = await prisma.childPlan.create({
    data: {
      userId: user.id,
      name: clean,
      details: JSON.stringify(defaultChildDetails(clean === "Baby" ? "" : clean)),
      plan: JSON.stringify(defaultChildPlan()),
    },
  });
  revalidatePath("/baby");
  return { ok: true, id: created.id };
}

export async function deleteChild(childId: string): Promise<Result> {
  const user = await requireUser();
  const res = await prisma.childPlan.deleteMany({ where: { id: String(childId), userId: user.id } });
  if (res.count === 0) return { error: "Child not found." };
  revalidatePath("/baby");
  return { ok: true };
}

export async function saveChildDetails(childId: string, payload: string): Promise<Result> {
  const user = await requireUser();
  if (typeof payload !== "string" || payload.length > MAX_PAYLOAD) return { error: "Details are too large to save." };
  const details = sanitizeChildDetails(parseJson(payload));
  const res = await prisma.childPlan.updateMany({
    where: { id: String(childId), userId: user.id },
    data: { details: JSON.stringify(details), name: displayName(details, "Baby") },
  });
  if (res.count === 0) return { error: "Child not found." };
  revalidatePath("/baby");
  return { ok: true };
}

export async function saveChildPlan(childId: string, payload: string): Promise<Result> {
  const user = await requireUser();
  if (typeof payload !== "string" || payload.length > MAX_PAYLOAD) return { error: "Plan is too large to save." };
  const plan = sanitizeChildPlan(parseJson(payload));
  const res = await prisma.childPlan.updateMany({
    where: { id: String(childId), userId: user.id },
    data: { plan: JSON.stringify(plan) },
  });
  if (res.count === 0) return { error: "Child not found." };
  revalidatePath("/baby");
  return { ok: true };
}
