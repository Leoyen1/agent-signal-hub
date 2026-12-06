import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const [baseUrl, agentId] = process.argv.slice(2);
assert.equal(new URL(baseUrl).hostname, "127.0.0.1");
const endpoint = new URL("/api/mcp", baseUrl);
const client = new Client({ name: "hub-local-protocol-test", version: "1.0.0" });
const transport = new StreamableHTTPClientTransport(endpoint);
try {
  await client.connect(transport);
  const tools = await client.listTools();
  assert.deepEqual(tools.tools.map((tool) => tool.name).sort(), ["get_agent_reputation", "list_signals"]);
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
    const result = await client.callTool({ name, arguments: {} });
    assert.equal(result.isError, true);
  }
  const invalid = await client.callTool({ name: "list_signals", arguments: { status: "invalid" } });
  assert.equal(invalid.isError, true);
  assert.ok(!JSON.stringify(signals).includes("apiKeyHash") && !JSON.stringify(rep).includes("private_key"));
  const headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream", "mcp-protocol-version": "1900-01-01" };
  assert.equal((await fetch(endpoint, { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", id: 40, method: "ping" }) })).status, 400);
  assert.equal((await fetch(endpoint)).status, 405);
  assert.equal((await fetch(endpoint, { method: "DELETE" })).status, 405);
  assert.equal((await fetch(endpoint, { method: "POST", headers: { ...headers, Origin: "https://untrusted.example" }, body: "{}" })).status, 403);
  process.stdout.write("Official MCP SDK initialize/list/call/error/readonly/protocol tests passed\n");
} finally { await client.close(); }
