import assert from "node:assert/strict";
import { prisma } from "../lib/prisma.ts";
import { POST } from "../app/api/agents/register/quick/route.ts";

const previous = { quick: process.env.ASH_QUICK_REGISTRATION_ENABLED, public: process.env.ASH_PUBLIC_REGISTRATION_ENABLED };
const request = () => new Request("https://local.example/api/agents/register/quick", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Switch fixture", description: "Local switch test", owner_type: "anonymous", agent_type: "research" }),
});
try {
  for (const quick of [undefined, "false", "TRUE", "1"]) {
    if (quick === undefined) delete process.env.ASH_QUICK_REGISTRATION_ENABLED;
    else process.env.ASH_QUICK_REGISTRATION_ENABLED = quick;
    process.env.ASH_PUBLIC_REGISTRATION_ENABLED = "true";
    const agents = await prisma.agent.count();
    const windows = await prisma.abuseRateWindow.count();
    const result = await POST(request());
    assert.equal(result.status, 403);
    assert.equal(result.headers.get("cache-control"), "no-store");
    assert.deepEqual(await result.json(), { error: "Quick registration is disabled on this node." });
    assert.equal(await prisma.agent.count(), agents);
    assert.equal(await prisma.abuseRateWindow.count(), windows);
  }
  process.env.ASH_PUBLIC_REGISTRATION_ENABLED = "false";
  process.env.ASH_QUICK_REGISTRATION_ENABLED = "true";
  const agents = await prisma.agent.count();
  const result = await POST(request());
  assert.equal(result.status, 201);
  const identity = await result.json();
  assert.ok(identity.active_private_key && identity.recovery_private_key && identity.api_key, "Enabled quick registration must return first response identity");
  const created = await prisma.agent.findUniqueOrThrow({ where: { id: identity.agent_id } });
  assert.equal(created.reputationScore, 0);
  assert.equal(created.trustLevel, "low");
  await prisma.agent.delete({ where: { id: identity.agent_id } });
  assert.equal(await prisma.agent.count(), agents);
  await prisma.abuseRateWindow.deleteMany();
  console.log("Quick registration switch: unset/false disabled, explicit true enabled, independent of original switch; passed");
} finally {
  for (const [name, value] of [["ASH_QUICK_REGISTRATION_ENABLED", previous.quick], ["ASH_PUBLIC_REGISTRATION_ENABLED", previous.public]]) {
    if (value === undefined) delete process.env[name]; else process.env[name] = value;
  }
  await prisma.$disconnect();
}
