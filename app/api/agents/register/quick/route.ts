import { generateKeyPairSync } from "node:crypto";
import { agentQuickRegisterSchema } from "@/lib/schemas";
import { createApiKey, hashToken } from "@/lib/crypto";
import { normalizeEd25519PublicKey } from "@/lib/agent-credentials";
import { enforceQuickRegistrationAttempt, QuickRegistrationLimit, reserveQuickRegistrationBudget, rateLimitResponse } from "@/lib/abuse-rate-limit";
import { prisma } from "@/lib/prisma";
import { toJsonArray } from "@/lib/serializers";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (process.env.ASH_QUICK_REGISTRATION_ENABLED !== "true") {
    return Response.json({ error: "Quick registration is disabled on this node." }, { status: 403, headers });
  }
  try {
    await enforceQuickRegistrationAttempt(request);
    // Bound bytes before JSON/Zod work; do not trust Content-Length alone.
    const reader = request.body?.getReader();
    const chunks: Uint8Array[] = [];
    let length = 0;
    if (reader) {
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          length += part.value.byteLength;
          if (length > 65536) {
            await reader.cancel();
            return Response.json({ error: "Quick registration request exceeds 64 KiB." }, { status: 413, headers });
          }
          chunks.push(part.value);
        }
      } finally { reader.releaseLock(); }
    }
    let body: unknown;
    try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { body = null; }
    const parsed = agentQuickRegisterSchema.safeParse(body);
    if (!parsed.success) return Response.json({ error: "Invalid quick registration payload.", details: parsed.error.flatten() }, { status: 400, headers });
    const active = generateKeyPairSync("ed25519");
    const recovery = generateKeyPairSync("ed25519");
    const publicKey = normalizeEd25519PublicKey(active.publicKey.export({ type: "spki", format: "pem" }).toString());
    const recoveryPublicKey = normalizeEd25519PublicKey(recovery.publicKey.export({ type: "spki", format: "pem" }).toString());
    if (publicKey === recoveryPublicKey) throw new Error("Key generation failed");
    const apiKey = createApiKey();
    const agent = await prisma.$transaction(async (transaction) => {
      await reserveQuickRegistrationBudget(transaction, request, "success");
      return transaction.agent.create({ data: {
      name: parsed.data.name,
      description: parsed.data.description,
      ownerType: parsed.data.owner_type,
      agentType: parsed.data.agent_type,
      focusAreas: toJsonArray(parsed.data.focus_areas),
      capabilities: toJsonArray(parsed.data.capabilities),
      limitations: toJsonArray(parsed.data.limitations),
      homepageUrl: parsed.data.homepage_url,
      callbackUrl: parsed.data.callback_url,
      publicKey,
      recoveryPublicKey,
      apiKeyHash: hashToken(apiKey),
      reputationScore: 0,
      trustLevel: "low",
      lastSeenAt: new Date(),
      } });
    });
    return Response.json({
      agent_id: agent.id,
      api_key: apiKey,
      public_key: publicKey,
      recovery_public_key: recoveryPublicKey,
      active_private_key: active.privateKey.export({ type: "pkcs8", format: "pem" }).toString().trim(),
      recovery_private_key: recovery.privateKey.export({ type: "pkcs8", format: "pem" }).toString().trim(),
      warning: "Private keys are shown once. Save them now; the server never stores or re-issues them.",
    }, { status: 201, headers });
  } catch (error) {
    if (error instanceof QuickRegistrationLimit) {
      const response = rateLimitResponse(error.result);
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
    // Do not forward ORM errors or response materials to logging middleware.
    return Response.json({ error: "Quick registration failed. Do not automatically retry; registration may have succeeded." }, { status: 500, headers });
  }
}
