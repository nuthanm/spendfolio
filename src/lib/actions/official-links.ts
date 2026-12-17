"use server";

import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";

type Result = { ok: true } | { error: string };

export type LinkModule = "house" | "baby";

export type OfficialLinkRow = {
  id: string;
  title: string;
  url: string;
  steps: string;
  updatedAt: string;
};

export type OfficialLinkInput = { title: string; url: string; steps: string };

const MODULES: readonly LinkModule[] = ["house", "baby"];

function cleanModule(value: unknown): LinkModule | null {
  return MODULES.includes(value as LinkModule) ? (value as LinkModule) : null;
}

/** Accepts "example.gov.in/path" too, and only keeps http(s) addresses. */
function cleanUrl(raw: unknown): string | null {
  let value = String(raw ?? "").trim();
  if (!value) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = `https://${value}`;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
    return url.toString().slice(0, 2000);
  } catch {
    return null;
  }
}

function clean(input: OfficialLinkInput): OfficialLinkInput | { error: string } {
  const url = cleanUrl(input?.url);
  if (!url) return { error: "Enter a valid website link, like https://example.gov.in" };
  const title = String(input?.title ?? "").trim().slice(0, 120) || new URL(url).hostname;
  const steps = String(input?.steps ?? "").replace(/\r\n/g, "\n").trim().slice(0, 10000);
  return { title, url, steps };
}

export async function listOfficialLinks(module: LinkModule): Promise<OfficialLinkRow[]> {
  const user = await requireUser();
  const mod = cleanModule(module);
  if (!mod) return [];
  const rows = await prisma.officialLink.findMany({
    where: { userId: user.id, module: mod },
    orderBy: [{ title: "asc" }, { createdAt: "asc" }],
  });
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    url: r.url,
    steps: r.steps,
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function addOfficialLink(module: LinkModule, input: OfficialLinkInput): Promise<Result> {
  const user = await requireUser();
  const mod = cleanModule(module);
  if (!mod) return { error: "Unknown section." };
  const data = clean(input);
  if ("error" in data) return data;
  await prisma.officialLink.create({ data: { ...data, module: mod, userId: user.id } });
  return { ok: true };
}

export async function updateOfficialLink(id: string, input: OfficialLinkInput): Promise<Result> {
  const user = await requireUser();
  const data = clean(input);
  if ("error" in data) return data;
  const { count } = await prisma.officialLink.updateMany({ where: { id: String(id), userId: user.id }, data });
  return count ? { ok: true } : { error: "Link not found." };
}

export async function deleteOfficialLink(id: string): Promise<Result> {
  const user = await requireUser();
  const { count } = await prisma.officialLink.deleteMany({ where: { id: String(id), userId: user.id } });
  return count ? { ok: true } : { error: "Link not found." };
}
