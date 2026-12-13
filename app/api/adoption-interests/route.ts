import { z } from "zod";
import { enforceAdoptionInterestRateLimit, rateLimitResponse } from "@/lib/abuse-rate-limit";
import { isResidentSlug } from "@/lib/residents";
import { prisma } from "@/lib/prisma";


const interestSchema = z.object({
  email: z.string().trim().email().max(254),
  resident_slug: z.string().refine(isResidentSlug),
  hunting_ground: z.string().trim().max(300, "hunting_ground").optional().default(""),
  minimum_reward: z.string().trim().max(80, "minimum_reward").optional().default(""),
  free_only: z.boolean().default(false),
  extra_note: z.string().max(200).optional().default(""),
});

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin) {
    let expectedOrigin: string;
    try {
      expectedOrigin = new URL(process.env.NEXT_PUBLIC_APP_URL ?? "").origin;
    } catch {
      return Response.json({ error: "Submission origin is not configured.", code: "origin_configuration" }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    try {
      if (new URL(origin).origin !== expectedOrigin) {
        return Response.json({ error: "Cross-origin submissions are not accepted.", code: "origin_mismatch", field: "origin" }, { status: 403, headers: { "Cache-Control": "no-store" } });
      }
    } catch {
      return Response.json({ error: "Invalid request origin.", code: "origin_mismatch", field: "origin" }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 4096) return Response.json({ error: "Request is too large." }, { status: 413 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return Response.json({ error: "Invalid request payload.", field: "form" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  const parsed = interestSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0];
    const fieldName = field === "email" || field === "resident_slug" || field === "hunting_ground" || field === "minimum_reward" || field === "free_only"
      ? field
      : "form";
    return Response.json({ error: "A form field is invalid.", code: "field_invalid", field: fieldName }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  // Quietly discard likely autofill/bot submissions without falsely reporting success.
  if (parsed.data.extra_note.trim()) return Response.json({ ok: false, discarded: true, reason: "submission_not_recorded" }, { status: 202, headers: { "Cache-Control": "no-store" } });

  const limit = await enforceAdoptionInterestRateLimit(request);
  if (limit) {
    const response = rateLimitResponse(limit);
    return Response.json({ ...await response.json(), code: "rate_limited" }, { status: response.status, headers: { "Cache-Control": "no-store", "Retry-After": response.headers.get("Retry-After") ?? "1" } });
  }

  const interest = await prisma.$transaction(async (tx) => {
    const email = parsed.data.email.toLowerCase();
    const registration = await tx.scoutAdoptionInterest.create({ data: {
      email,
      residentSlug: parsed.data.resident_slug,
      huntingGround: parsed.data.hunting_ground || null,
      minimumReward: parsed.data.minimum_reward || null,
      freeOnly: parsed.data.free_only,
    }, select: { id: true, residentSlug: true } });
    const [receipt] = await tx.$queryRaw<Array<{ number: bigint }>>`
      INSERT INTO "ScoutAdoptionReceipt" ("interestId") VALUES (${registration.id})
      RETURNING "number"
    `;
    return { ...registration, registrationNumber: Number(receipt.number) };
  });
  return Response.json({
    ok: true,
    registration_number: interest.registrationNumber,
    resident_slug: interest.residentSlug,
  }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
