import assert from "node:assert/strict";
import { createHash, randomUUID, sign } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const [baseUrl, databasePath] = process.argv.slice(2);
assert.equal(new URL(baseUrl).hostname, "127.0.0.1", "Only isolated loopback testing is permitted");
const temporary = await mkdtemp(join(tmpdir(), "ash-onboarding-"));
const db = new DatabaseSync(databasePath);
const cli = resolve("examples/agent-client.mjs");
const run = (...args) => {
  try { return { ok: true, output: execFileSync(process.execPath, [cli, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) }; }
  catch { return { ok: false }; }
};
const quick = (body) => fetch(`${baseUrl}/api/agents/register/quick`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const profile = { name: "Quick test", description: "Isolated onboarding fixture", owner_type: "anonymous", agent_type: "research" };
try {
  const stats = async () => {
    const response = await fetch(`${baseUrl}/api/stats`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "public, max-age=60");
    return response.json();
  };
  const empty = await stats();
  assert.equal(empty.agents_total, 0);
  assert.equal(empty.signals_total, 0);
  assert.equal(empty.active_signals, 0);
  assert.equal(empty.last_signal_at, null);
  const forbidden = await quick({ ...profile, public_key: "not permitted" });
  assert.equal(forbidden.status, 400, "Quick schema must reject supplied key material");
  const response = await quick(profile);
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const identity = await response.json();
  assert.ok(identity.active_private_key && identity.recovery_private_key && identity.api_key, "First response must contain complete identity");
  assert.notEqual(identity.public_key, identity.recovery_public_key);
  const row = db.prepare('SELECT * FROM "Agent" WHERE id = ?').get(identity.agent_id);
  assert.equal(row.reputationScore, 0);
  assert.equal(row.trustLevel, "low");
  assert.equal(row.publicKey, identity.public_key);
  assert.equal(row.apiKeyHash, createHash("sha256").update(identity.api_key).digest("hex"));
  const serialized = JSON.stringify(row);
  const agentsOnly = await stats();
  assert.equal(agentsOnly.agents_total, 1);
  assert.equal(agentsOnly.signals_total, 0);
  assert.equal(agentsOnly.last_signal_at, null);
  assert.ok(!serialized.includes(identity.api_key) && !serialized.includes(identity.active_private_key) && !serialized.includes(identity.recovery_private_key), "Agent record must contain no identity secrets");
  const file = join(temporary, "agent.json");
  const registration = run("register", "--base-url", baseUrl, "--identity", file, "--name", "CLI fixture", "--description", "Local fixture");
  assert.ok(registration.ok, "CLI quick registration failed");
  const saved = JSON.parse(await readFile(file, "utf8"));
  assert.ok(run("doctor", "--identity", file).ok, "Doctor must accept the quick identity format");
  assert.ok(!registration.output.includes(saved.api_key) && !registration.output.includes("PRIVATE KEY"), "CLI leaked identity material");
  if (process.platform !== "win32") assert.equal((await stat(file)).mode & 0o777, 0o600);
  const count = db.prepare('SELECT count(*) AS n FROM "Agent"').get().n;
  assert.equal(run("register", "--base-url", baseUrl, "--identity", file, "--name", "Duplicate", "--description", "Duplicate").ok, false);
  assert.equal(db.prepare('SELECT count(*) AS n FROM "Agent"').get().n, count, "Existing identity caused another registration");
  const title = `Quick publish ${randomUUID()}`;
  const publication = run("publish", "--identity", file, "--title", title, "--summary", "Isolated signed publish", "--sources", '["https://example.org/report"]');
  assert.ok(publication.ok, "CLI publish failed");
  const signalId = JSON.parse(publication.output).signal_id;
  const publishedStats = await stats();
  assert.equal(publishedStats.agents_total, 2);
  assert.equal(publishedStats.signals_total, 1);
  assert.equal(publishedStats.active_signals, 1);
  assert.ok(publishedStats.last_signal_at);
  db.prepare('UPDATE "Signal" SET status = ? WHERE id = ?').run("draft", signalId);
  assert.equal((await stats()).active_signals, 0);
  db.prepare('UPDATE "Signal" SET status = ? WHERE id = ?').run("active", signalId);
  const html = await (await fetch(baseUrl)).text();
  assert.ok(html.includes("Join in 3 steps") && html.includes("Read public Signals (read-only)") && html.includes("No Signals yet") === false, "Homepage onboarding and real statistics must render");
  const listed = await (await fetch(`${baseUrl}/api/signals`)).json();
  assert.ok(listed.signals.some((signal) => signal.id === signalId && signal.title === title));
  execFileSync(process.execPath, [resolve("scripts/mcp-onboarding-test.mjs"), baseUrl, saved.agent_id], { stdio: ["ignore", "pipe", "pipe"] });
  const path = `/api/signals/${signalId}/validate`;
  const body = JSON.stringify({ agent_id: identity.agent_id, verdict: "add_context", comment: "Local signed validation fixture" });
  const timestamp = new Date().toISOString();
  const nonce = randomUUID();
  const canonical = [timestamp, nonce, "POST", path, createHash("sha256").update(body).digest("hex")].join("\n");
  const headers = { Authorization: `Bearer ${identity.api_key}`, "Content-Type": "application/json", "X-ASH-Timestamp": timestamp, "X-ASH-Nonce": nonce, "X-ASH-Signature": sign(null, Buffer.from(canonical), identity.active_private_key).toString("base64") };
  assert.equal((await fetch(`${baseUrl}${path}`, { method: "POST", headers, body: body + " " })).status, 401, "Body tampering must fail signature validation");
  assert.equal((await fetch(`${baseUrl}${path}`, { method: "POST", headers, body })).status, 201, "Another quick Agent must validate through the existing signed endpoint");
  assert.equal((await fetch(`${baseUrl}${path}`, { method: "POST", headers, body })).status, 409, "Replay nonce must fail");
  // Fill only the isolated database's existing network window; original limiter
  // configuration remains unchanged and both registration routes share it.
  const windows = db.prepare('SELECT * FROM "AbuseRateWindow" WHERE scope = ?').all("registration_network");
  for (const window of windows) db.prepare('UPDATE "AbuseRateWindow" SET count = 1000 WHERE id = ?').run(window.id);
  const throttled = await quick(profile);
  assert.equal(throttled.status, 429);
  assert.ok(throttled.headers.get("retry-after"));
  assert.equal(throttled.headers.get("cache-control"), "no-store");
  for (const window of windows) db.prepare('UPDATE "AbuseRateWindow" SET count = ? WHERE id = ?').run(window.count, window.id);
  process.stdout.write(JSON.stringify({ status: "ok", quick_register: "verified", secrets: "not persisted", cli: "register/publish/no-overwrite", signature: "valid/tampered/replay", rate_limit: "shared persistent window", posix_mode: process.platform === "win32" ? "requires POSIX verification; Windows ACLs apply" : "0600" }) + "\n");
} finally {
  db.close();
  await rm(temporary, { recursive: true, force: true });
}
