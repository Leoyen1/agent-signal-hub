import assert from "node:assert/strict";
import { prisma } from "../lib/prisma.ts";
import { POST } from "../app/api/agents/register/quick/route.ts";
import { reserveQuickRegistrationBudget, QuickRegistrationLimit } from "../lib/abuse-rate-limit.ts";

process.env.ASH_QUICK_REGISTRATION_ENABLED = "true";
process.env.ASH_TRUSTED_PROXY_HOPS = "1";
process.env.QUICK_REGISTRATION_ATTEMPTS_PER_NETWORK_PER_MINUTE = "2";
process.env.QUICK_REGISTRATION_ATTEMPTS_GLOBAL_PER_MINUTE = "100";
process.env.QUICK_REGISTRATION_SUCCESSES_GLOBAL_PER_HOUR = "2";
process.env.QUICK_REGISTRATION_SUCCESSES_PER_NETWORK_PER_HOUR = "2";
const request = (ip, body = "{") => new Request("https://local.example/api/agents/register/quick", { method: "POST", headers: { "Content-Type": "application/json", "X-Forwarded-For": ip }, body });
const rows = () => prisma.abuseRateWindow.findMany({ where: { scope: { startsWith: "quick_" } }, orderBy: { id: "asc" } });
try {
  const legacyBefore = await prisma.abuseRateWindow.findMany({ where: { scope: { startsWith: "registration_" } } });
  const agentsBefore = await prisma.agent.count();
  assert.equal((await POST(request("192.0.2.1"))).status, 400);
  assert.equal((await POST(request("192.0.2.1", "{}"))).status, 400);
  const beforeBlocked = await rows();
  assert.equal((await POST(request("192.0.2.1"))).status, 429);
  assert.deepEqual(await rows(), beforeBlocked, "Network rejection must not consume global attempt capacity");
  assert.equal(await prisma.agent.count(), agentsBefore);
  assert.ok(!(await rows()).some((row) => row.scope.startsWith("quick_success")));
  assert.equal((await POST(request("192.0.2.2", "x".repeat(65537)))).status, 413);
  const now = new Date();
  // SQLite serializes writes. Conditional reservations must never exceed slots
  // even with callers starting concurrently. Busy/rolled-back work counts zero.
  const results = await Promise.allSettled(Array.from({ length: 8 }, (_, index) => prisma.$transaction(async (tx) => {
    await reserveQuickRegistrationBudget(tx, request(`198.51.100.${index + 1}`), "success", now);
    return tx.agent.create({ data: { name: "Concurrent quick fixture", description: "Isolated budget test", ownerType: "anonymous", agentType: "research", apiKeyHash: `quick-budget-${process.pid}-${index}` } });
  }, { maxWait: 10000, timeout: 15000 })));
  assert.equal(results.filter((item) => item.status === "fulfilled").length, 2);
  assert.equal(await prisma.agent.count(), agentsBefore + 2);
  const global = (await rows()).find((row) => row.scope === "quick_success_global");
  assert.equal(global.count, 2);
  assert.ok(results.filter((item) => item.status === "rejected").every((item) => item.reason instanceof QuickRegistrationLimit));
  await prisma.abuseRateWindow.deleteMany({ where: { scope: { startsWith: "quick_success" } } });
  await assert.rejects(prisma.$transaction(async (tx) => {
    await reserveQuickRegistrationBudget(tx, request("203.0.113.1"), "success", now);
    throw new Error("Simulated insert failure");
  }));
  assert.equal((await rows()).filter((row) => row.scope.startsWith("quick_success")).length, 0);
  assert.deepEqual(await prisma.abuseRateWindow.findMany({ where: { scope: { startsWith: "registration_" } } }), legacyBefore);
  console.log("Quick-only attempt/success quotas: invalid input, oversized body, network-first isolation, concurrent slots and rollback passed");
} finally {
  await prisma.agent.deleteMany({ where: { apiKeyHash: { startsWith: `quick-budget-${process.pid}-` } } });
  await prisma.abuseRateWindow.deleteMany({ where: { scope: { startsWith: "quick_" } } });
  await prisma.$disconnect();
}
