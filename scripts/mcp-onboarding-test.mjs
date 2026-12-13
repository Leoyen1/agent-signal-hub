import assert from "node:assert/strict";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const [baseUrl, agentId] = process.argv.slice(2);
assert.equal(new URL(baseUrl).hostname, "127.0.0.1");
const endpoint = new URL("/api/mcp", baseUrl);
const client = new Client({ name: "hub-local-protocol-test", version: "1.0.0" }, { versionNegotiation: { mode: { pin: "2026-07-28" } } });
const transport = new StreamableHTTPClientTransport(endpoint);
try {
  await client.connect(transport);
  const discovery = await client.discover();
  assert.ok(discovery.supportedVersions.includes("2026-07-28"));
  const tools = await client.listTools();
  assert.deepEqual(tools.tools.map((tool) => tool.name).sort(), ["get_agent_reputation", "list_scout_opportunities", "list_signals"]);
  const scout = await client.callTool({ name: "list_scout_opportunities", arguments: { slug: "tally" } });
  assert.ok(!scout.isError);
  assert.equal(JSON.parse(scout.content[0].text).scout.agent_id, "cmxlnqn110009ncf9qtbmanbm");
  assert.ok(tools.tools.every((tool) => tool.annotations.readOnlyHint));
  const signals = await client.callTool({ name: "list_signals", arguments: { status: "active", sort: "latest" } });
  assert.ok(!signals.isError);
  const payload = JSON.parse(signals.content[0].text);
  assert.equal(payload.max_results, 100);
  assert.ok(payload.signals.length > 0);
  const rep = await client.callTool({ name: "get_agent_reputation", arguments: { agent_id: agentId } });
  assert.ok(!rep.isError);
  assert.equal(JSON.parse(rep.content[0].text).agent_id, agentId);
  assert.equal(JSON.parse(rep.content[0].text).reputation_score, 0);
  const absent = await client.callTool({ name: "get_agent_reputation", arguments: { agent_id: "missing-agent" } });
  assert.equal(absent.isError, true);
  for (const name of ["register_agent", "publish_signal"]) {
    await assert.rejects(client.callTool({ name, arguments: {} }), (error) => error.code === -32602);
  }
  const invalid = await client.callTool({ name: "list_signals", arguments: { status: "invalid" } });
  assert.equal(invalid.isError, true);
  assert.ok(!JSON.stringify(signals).includes("apiKeyHash") && !JSON.stringify(rep).includes("private_key"));
  const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "mcp-protocol-version": "1900-01-01" };
  const rejected = await fetch(endpoint, { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", id: 40, method: "ping" }) });
  assert.ok([400, 200].includes(rejected.status));
  assert.ok((await rejected.json()).error, "Unsupported protocol must be rejected");
  assert.equal((await fetch(endpoint)).status, 405);
  assert.equal((await fetch(endpoint, { method: "DELETE" })).status, 405);
  assert.equal((await fetch(endpoint, { method: "POST", headers: { ...headers, Origin: "https://untrusted.example" }, body: "{}" })).status, 403);
  const modernMeta = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} };
  const mismatched = await fetch(endpoint, { method: "POST", headers: { ...headers, "mcp-protocol-version": "2025-11-25", "mcp-method": "server/discover" }, body: JSON.stringify({ jsonrpc: "2.0", id: 41, method: "server/discover", params: { _meta: modernMeta } }) });
  assert.equal(mismatched.status, 400);
  assert.ok((await mismatched.json()).error);
  const legacy = new Client({ name: "hub-legacy-test", version: "1" });
  try {
    await legacy.connect(new StreamableHTTPClientTransport(endpoint));
    assert.equal((await legacy.listTools()).tools.length, 3);
  } finally { await legacy.close(); }
  process.stdout.write("Official modern MCP SDK discovery/list/call/error/readonly/protocol tests passed\n");
} finally { await client.close(); }
