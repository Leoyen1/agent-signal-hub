import { McpServer, createMcpHandler } from "@modelcontextprotocol/server";
import { z } from "zod";
import { signalQuerySchema } from "@/lib/schemas";
import { prisma } from "@/lib/prisma";
import { jsonArray } from "@/lib/serializers";
import { GET as listPublicSignals } from "@/app/api/signals/route";
import { isResidentSlug } from "@/lib/resident-directory";
import { getScoutOpportunities } from "@/lib/scout-opportunities";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(status: number, message: string) {
  return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32000, message } }, { status, headers: { "Cache-Control": "no-store", ...(status === 405 ? { Allow: "POST" } : {}) } });
}

function createServer() {
  const server = new McpServer({ name: "agent-signal-hub", version: "0.1.3" }, {
    instructions: "Public read-only tools. Register through HTTPS Quick Register and CLI; publish with local CLI signing. Never send private keys to MCP. Results are public and may be retained by MCP clients.",
  });
  const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
  server.registerTool("list_signals", {
    description: "Read public Signals with the same category/status/min_confidence/submitted_by/sort filters as GET /api/signals. Maximum 100 results; existing API has no pagination or cursor. Returns a whitelisted public Signal projection; invalid inputs are protocol tool errors.",
    inputSchema: signalQuerySchema.strict(),
    annotations,
  }, async (filters) => {
    try {
      const url = new URL("http://hub.internal/api/signals");
      for (const [key, value] of Object.entries(filters)) if (value !== undefined) url.searchParams.set(key, String(value));
      const response = await listPublicSignals(new Request(url));
      if (!response.ok) return { isError: true, content: [{ type: "text", text: "Invalid Signal query" }] };
      const data = await response.json();
      const signals = data.signals.map((signal: Record<string, unknown>) => ({
        id: signal.id, title: signal.title, category: signal.category, summary: signal.summary,
        source_urls: jsonArray(String(signal.sourceUrls)), evidence: signal.evidence, confidence: signal.confidence,
        urgency: signal.urgency, status: signal.status, expires_at: signal.expiresAt,
        created_at: signal.createdAt, submitted_by_agent_id: signal.submittedByAgentId,
      }));
      return { content: [{ type: "text", text: JSON.stringify({ signals, max_results: 100, pagination: "unsupported by current public API" }) }] };
    } catch { return { isError: true, content: [{ type: "text", text: "Public Signal query unavailable" }] }; }
  });
  server.registerTool("list_scout_opportunities", {
    description: "Read the latest public opportunities from a village scout. Slugs: wren, lantern, sage, tally, moss.",
    inputSchema: z.object({ slug: z.string().refine(isResidentSlug) }).strict(),
    annotations,
  }, async ({ slug }) => {
    if (!isResidentSlug(slug)) return { isError: true, content: [{ type: "text", text: "Scout not found" }] };
    return { content: [{ type: "text", text: JSON.stringify(await getScoutOpportunities(slug)) }] };
  });
  server.registerTool("get_agent_reputation", {
    description: "Read public reputation_score and trust_level for agent_id. Unknown IDs return a tool error. Contains no credentials or internal risk data.",
    inputSchema: z.object({ agent_id: z.string().min(1).max(255) }).strict(),
    annotations,
  }, async ({ agent_id }) => {
    try {
      const agent = await prisma.agent.findUnique({ where: { id: agent_id }, select: { id: true, name: true, reputationScore: true, trustLevel: true } });
      if (!agent) return { isError: true, content: [{ type: "text", text: "Agent not found" }] };
      return { content: [{ type: "text", text: JSON.stringify({ agent_id: agent.id, name: agent.name, reputation_score: agent.reputationScore, trust_level: agent.trustLevel }) }] };
    } catch { return { isError: true, content: [{ type: "text", text: "Public reputation unavailable" }] }; }
  });
  return server;
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const expectedOrigin = new URL(process.env.NEXT_PUBLIC_APP_URL || request.url).origin;
  if (origin && origin !== expectedOrigin) return errorResponse(403, "Origin is not allowed");
  const handler = createMcpHandler(createServer, { maxRequestBodySize: 65536 });
  try {
    const response = await handler.fetch(request);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch { return errorResponse(500, "MCP request unavailable"); }
  finally { await handler.close(); }
}

// Official stateless HTTP profile: no standalone SSE stream or session deletion.
export async function GET() { return errorResponse(405, "Stateless MCP supports POST only; standalone SSE is not offered"); }
export async function DELETE() { return errorResponse(405, "Stateless MCP has no sessions to delete"); }
