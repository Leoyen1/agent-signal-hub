import { hash } from "bcryptjs";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { enforceAdoptionInterestRateLimit, rateLimitResponse } from "@/lib/abuse-rate-limit";
import { isResidentSlug } from "@/lib/residents";
import { prisma } from "@/lib/prisma";
import { credentials, guard, newSession, preferences, reply } from "@/lib/scout-owner";

const schema = z.object({
  ...credentials,
  resident_slug: z.string().refine(isResidentSlug),
  ...z.object(preferences).partial().shape,
  extra_note: z.string().max(200).optional(),
});

export async function POST(request: Request) {
  const denied = guard(request);
  if (denied) return denied;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(400, { code: "field_invalid", field: parsed.error.issues[0].path[0] ?? "form" });
  const input = parsed.data;
  if (input.extra_note?.trim()) return reply(202, { ok: false, discarded: true });
  const limit = await enforceAdoptionInterestRateLimit(request);
  if (limit) {
    const response = rateLimitResponse(limit);
    return Response.json({ ...await response.json(), code: "rate_limited" }, { status: 429, headers: response.headers });
  }
  const email = input.email;
  const residentSlug = input.resident_slug;
  const session = newSession();
  const passwordHash = await hash(input.password, 12);
  try {
    const number = await prisma.$transaction(async tx => {
      const registration = await tx.scoutAdoptionInterest.create({ data: {
        email, residentSlug, huntingGround: input.hunting_ground || null,
        minimumReward: input.minimum_reward || null, freeOnly: input.free_only ?? false,
        owner: { create: { email, residentSlug, passwordHash, ...session.data } },
      } });
      const [receipt] = await tx.$queryRaw<{number: bigint}[]>`
        INSERT INTO "ScoutAdoptionReceipt" ("interestId") VALUES (${registration.id}) RETURNING "number"
      `;
      return Number(receipt.number);
    });
    return reply(201, { ok: true, registration_number: number, resident_slug: residentSlug }, session.token);
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
    const existing = await prisma.scoutOwner.count({ where: { email } });
    return reply(409, { code: existing ? "registered" : "taken" });
  }
}
