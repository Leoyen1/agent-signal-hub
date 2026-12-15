import { isResidentSlug } from "@/lib/resident-directory";
import { compare } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { enforceScoutLoginLimit, rateLimitResponse } from "@/lib/abuse-rate-limit";
import { credentials, guard, newSession, preferences, reply, sessionWhere } from "@/lib/scout-owner";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("login"), ...credentials }),
  z.object({ action: z.literal("logout") }),
  z.object({ action: z.literal("save"), ...preferences, resident_slug: z.string().refine(isResidentSlug).optional() }),
]);

export async function POST(request: Request) {
  const denied = guard(request);
  if (denied) return denied;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(400, { field: parsed.error.issues[0].path[0] });
  const input = parsed.data;
  if (input.action === "login") {
    const limit = await enforceScoutLoginLimit(request, input.email);
    if (limit) return rateLimitResponse(limit);
    const owner = await prisma.scoutOwner.findUnique({ where: { email: input.email } });
    const matches = await compare(input.password, owner?.passwordHash ??
      "$2b$12$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy");
    if (!owner || !matches) return reply(401, { code: "credentials" });
    const session = newSession();
    await prisma.scoutOwner.update({ where: { interestId: owner.interestId }, data: session.data });
    return reply(200, { ok: true }, session.token);
  }
  const where = await sessionWhere();
  if (input.action === "logout") {
    await prisma.scoutOwner.updateMany({ where, data: { sessionHash: null, expiresAt: null } });
    return reply(200, { ok: true }, "");
  }
  const saved = await prisma.$transaction(async tx => {
    const owner = await tx.scoutOwner.findFirst({ where, select: { interestId: true } });
    if (!owner) return false;
    const residentSlug = input.resident_slug;
    await tx.scoutAdoptionInterest.update({
      where: { id: owner.interestId },
      data: {
        huntingGround: input.hunting_ground || null,
        minimumReward: input.minimum_reward || null,
        freeOnly: input.free_only,
        residentSlug,
        owner: residentSlug ? { update: { residentSlug } } : undefined,
      },
    });
    return true;
  });
  return saved ? reply(200, { ok: true }) : reply(401, { code: "expired" });
}
