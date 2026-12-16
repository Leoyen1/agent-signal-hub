import assert from "node:assert/strict";
import { listing } from "../lib/open-today.ts";
import { openCopy } from "../lib/open-copy.ts";

const now = new Date("2026-12-14T10:00:00Z");
const sources = ["https://example.org/apply", "https://example.net/check"];
const evidence = "official_url: " + sources[0] + "\nentry_fee: free\nverified_at: 2026-12-14T09:00:00Z";
const signal = { title: "Fixture", evidence, opportunityReward: "USD 1,000",
  opportunityDeadline: new Date("2026-12-15T23:59:59Z"), expiresAt: new Date("2026-12-16") };
const check = (changes = {}, filters = {}) => listing({ ...signal, ...changes }, sources, filters, now);
assert.ok(check({}, { free: "1", by: "2026-12-15", min: "1000" })?.free);
for (const changes of [{ expiresAt: now }, { opportunityDeadline: now }, { opportunityReward: null },
  { evidence: "" }, { evidence: evidence.replace("09:", "12:") },
  { evidence: evidence.replace("/apply", "/other") }, { evidence: evidence.replace("free", "unknown") }]) {
  assert.equal(check(changes), null);
}
const paid = { evidence: evidence.replace("free", "$10") };
assert.equal(check(paid)?.free, false);
assert.equal(check(paid, { free: "1" }), null);
assert.equal(check({}, { min: "1001" }), null);
assert.equal(check({}, { by: "2026-12-14" }), null);
assert.ok(check({ opportunityReward: "$50/hour" }));
assert.equal(check({ opportunityReward: "$50/hour" }, { min: "5" }), null);
assert.equal(Object.keys(openCopy).length, 8);
for (const copy of Object.values(openCopy)) assert.deepEqual(Object.keys(copy), Object.keys(openCopy.en));
console.log("Open opportunities and eight locales passed");
