import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const secure = process.env.NODE_ENV === "production";
const name = secure ? "__Host-scout" : "scout";
const ttl = 7 * 86400;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
export const credentials = {
  email: z.string().trim().email().max(254).toLowerCase(),
  password: z.string().max(72).refine(p => [...p.trim()].length >= 12 && Buffer.byteLength(p) <= 72),
};
export const preferences = {
  hunting_ground: z.string().trim().max(300),
  minimum_reward: z.string().trim().max(80),
  free_only: z.boolean(),
};
export function newSession() {
  const token = randomBytes(32).toString("hex");
  return { token, data: { sessionHash: digest(token), expiresAt: new Date(Date.now() + ttl * 1000) } };
}
export async function sessionWhere() {
  const token = (await cookies()).get(name)?.value;
  return { sessionHash: token ? digest(token) : "", expiresAt: { gt: new Date() } };
}
export function reply(status: number, body: object, token?: string) {
  const response = NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
  if (token !== undefined) response.cookies.set(name, token, {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: token ? ttl : 0,
  });
  return response;
}
export function guard(request: Request) {
  let origin;
  try { origin = new URL(process.env.NEXT_PUBLIC_APP_URL ?? "").origin; }
  catch { return reply(503, { code: "origin_configuration" }); }
  if (request.headers.get("origin") !== origin) return reply(403, { code: "origin_mismatch" });
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reply(415, { code: "json" });
  if (Number(request.headers.get("content-length")) > 4096) return reply(413, { code: "size" });
}
export async function currentScout() {
  const owner = await prisma.scoutOwner.findFirst({
    where: await sessionWhere(), select: { interest: true },
  });
  if (!owner) return null;
  const interest = owner.interest;
  const [receipt] = await prisma.$queryRaw<{number: bigint}[]>`
    SELECT "number" FROM "ScoutAdoptionReceipt" WHERE "interestId" = ${interest.id}
  `;
  const count = await prisma.scoutOwner.count({ where: { residentSlug: interest.residentSlug } });
  return { count, number: Number(receipt.number), scout: interest.residentSlug,
    ground: interest.huntingGround ?? "", reward: interest.minimumReward ?? "", free: interest.freeOnly };
}
