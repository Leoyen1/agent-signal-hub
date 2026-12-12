import { z } from "zod";
import { enforceAdoptionInterestRateLimit, rateLimitResponse } from "@/lib/abuse-rate-limit";
import { isResidentSlug } from "@/lib/residents";
import { prisma } from "@/lib/prisma";

const interestSchema = z.object({
  email: z.string().trim().email().max(254),
  resident_slug: z.string().refine(isResidentSlug),
  hunting_ground: z.string().trim().max(300).optional().default(""),
  minimum_reward: z.string().trim().max(80).optional().default(""),
  free_only: z.boolean().default(false),
  website: z.string().max(200).optional().default(""),
});

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) {
        return Response.json({ error: "Cross-origin submissions are not accepted." }, { status: 403 });
      }
    } catch {
      return Response.json({ error: "Invalid request origin." }, { status: 403 });
    }
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 4096) return Response.json({ error: "Request is too large." }, { status: 413 });

  const limit = await enforceAdoptionInterestRateLimit(request);
  if (limit) return rateLimitResponse(limit);

  const body = await request.json().catch(() => null);
  const parsed = interestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Check the email and preference fields." }, { status: 400 });
  }

  // Quietly accept the honeypot while discarding the submission.
  if (parsed.data.website) return Response.json({ ok: true }, { status: 202 });

  await prisma.scoutAdoptionInterest.create({
    data: {
      email: parsed.data.email.toLowerCase(),
      residentSlug: parsed.data.resident_slug,
      huntingGround: parsed.data.hunting_ground || null,
      minimumReward: parsed.data.minimum_reward || null,
      freeOnly: parsed.data.free_only,
    },
  });

  return Response.json({ ok: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
