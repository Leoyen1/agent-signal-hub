# Final hardening review — 2026-12-06

Branch: feat/quick-onboarding. Input HEAD: 7f5f83ff0fc1a468d82be1f1f7731aae1045e1ac.
Scope: approved Quick Register gate/test/docs; rate-limit and proxy design only;
dependency audit only. No SDK or other dependency changes.

## Quick Register independent gate

Only exact `ASH_QUICK_REGISTRATION_ENABLED=true` permits the route. Unset, false,
uppercase TRUE and 1 return 403 JSON `Quick registration is disabled on this node.`
with Cache-Control:no-store before database counter access, body parsing, Agent
creation or Ed25519 generation. This is fail-closed in production and development.
ASH_PUBLIC_REGISTRATION_ENABLED has no influence on this gate. The original
invitation/PoW route is unchanged. The quick gate uses environment configuration at
request time; enabling is an operator decision, never a registration input.

Tests call the real route in the isolated integration database, verifying unset,
false and non-exact values with original public registration enabled, unchanged
Agent/counter counts, and true with original public registration disabled. Enabled
returns 201, first-response identity and 0/low; test secrets are never printed.
Integration HTTP server explicitly enables quick for its existing end-to-end tests.
README, Quickstart and production runbook document the new variable and default.

## Rate-limit design audit — proposal, not implemented

Current implementation: fixed-hour SQLite upserts, shared original/quick scopes,
global counter first, then network. Network rejection has already incremented
global. Quick consumes before JSON/schema validation, so invalid attempts count;
old route validates profile, keys, PoW and invite first. A rejected attempt can
increment counts above their limit. HMAC keys do not solve quota starvation.
Global default is 30/hour, network 5/hour. Shared NAT means shared allowance.

| Candidate | Failure accounting | Global starvation / concurrency | Shared IP impact | Storage / legacy impact |
| --- | --- | --- | --- | --- |
| A: network first, global second | malformed and schema-invalid quick attempts still consume both if network permits; network-denied requests no longer consume global | Stops repeated over-quota requests from one network burning global; distributed networks can still consume global without success; existing atomic upsert prevents lost increments but not atomic two-budget success | Still 5/hour shared NAT; no identity exists yet to divide users reliably | Existing table/scopes suffice; changing shared helper changes original behavior, so not approved as a shared edit |
| B: attempt limits separate from success capacity | all bounded admitted attempts consume attempt counters, even invalid JSON/schema; success counters increment only in transaction with Agent creation; rollback leaves no success consumption | Local attacker is bounded by attempt-network/global budget; distributed attempts can exhaust attempt budget but cannot consume success capacity without valid creation; conditional update and Agent insert must share a serializable transaction | NAT still shares attempt/success allowances; use explicit per-network budgets sized for NAT, no caller-supplied ID exemptions | Existing AbuseRateWindow can store new scope names, no migration needed; only quick route opts into new accounting |
| C: independent quick namespace | keep quick current failure accounting within quick-specific attempt counters | Protects original route budgets; quick global still exhaustible unless combined with B | Avoids quick users consuming invited users' budget but still shares NAT within quick | New scope strings only, same table; original helper untouched |

**Recommendation: B + C for Quick Register only, subject to Leo approval.** Keep
the old limiter and route byte-for-byte unchanged. Quick gets independent
`quick_attempt_network`, `quick_attempt_global`, `quick_success_network` and
`quick_success_global` scope names in existing AbuseRateWindow. Disabled requests
do not access counters. Reject overlarge body at edge and bounded reader before
schema parsing; accepted attempts count even if parse/schema invalid. Explicit
network-attempt check occurs before global-attempt consumption. Under a short
SQLite write transaction, check both attempt budgets and commit increments
together; only bounded admitted attempts enter parsing/key generation. Do not
count blocked network attempts against global; they can emit sanitized metrics.

After valid schema, generate keys outside the SQLite transaction (bounded by
attempt admission), then open a short transaction that conditionally reserves
both success budgets and creates Agent with API hash. Counter increments and
Agent insert either commit together or roll back. At capacity return 429 and
discard generated keys in process memory. Bound lock/busy retries without counting
twice; do not automatically retry a committed identity response. Use conditional
SQL `UPDATE ... WHERE count < limit` or equivalent transaction checks plus atomic
upserts for absent-window rows, not read-then-write outside a transaction. Scope
and window unique constraints already exist. Use the same timestamp per decision,
clear clock-window semantics and Retry-After to next boundary. Count a committed
Agent even if the response is subsequently lost: the identity really exists.

Proposed starting budgets for review, not new defaults: quick attempt 10/network/
minute and 120/global/minute; quick success 5/network/hour and 30/global/hour.
Finite global attempt budgets necessarily allow a distributed denial-of-admission;
edge throttling, monitoring and the fail-closed switch are essential. No numeric
policy can prove distinct humans/Agents behind NAT or a botnet. Size shared-network
quotas deliberately; use the unchanged invited path as an operator-approved fallback,
not a spoofable header exemption. Larger success quotas require an explicit capacity
decision. Migration not required: table stores arbitrary scope strings and counts.

Proposed code scope: new quick-specific helpers in lib/abuse-rate-limit.ts (preserve
all existing exports/behavior), quick route transactional success creation, isolated
limiter/concurrency tests and configuration docs. No schema or old route edits.
Tests: malformed/body-limit/schema failures count only attempts; exhausted network
does not increment global; quick never alters legacy scopes; many concurrent valid
requests create exactly min(network/global slots) Agents; insert/uniqueness failure
rolls success reservation back; time-boundary Retry-After; SQLite busy retry and
rollback; shared NAT behavior; old integration/PoW/invite checks unchanged. No rate
logic from this proposal has been implemented; await Leo approval.

## Nginx / trusted proxy deployment proposal — no config edits

Suggested exact quick location uses the existing `ash_registration_network` zone:
`location = /api/agents/register/quick` with
`limit_req zone=ash_registration_network burst=3 nodelay` (1 request/minute/IP,
same as the original dedicated route). Reusing this zone deliberately shares an
edge budget across old/quick for each real IP; choose a separate zone only after
Leo explicitly accepts different accounting. Preserve TLS forwarding, safe XFF
replacement, proxy timeouts, connection limits, 1MiB body ceiling and 429 Retry-After.
The exact location must restate needed proxy directives, because generic location
settings are not inherited. Confirm content/error responses never record secrets.

This dedicated rate supersedes the generic location's 2r/s burst20 write rule for
the quick path (location selection is not cumulative). Application SQLite hourly
budgets remain additional independent checks. burst3 allows a short small burst,
not more hourly application successes. Given NAT users share an address, rate/burst
must be reviewed against expected onboarding concurrency. Start conservative while
quick is disabled; do not interpret successful startup as proxy validation.

For Cloudflare -> Nginx -> App: trust only current verified Cloudflare CIDRs in the
Nginx real-IP module, use CF-Connecting-IP only for requests arriving from those
trusted peers; direct client-supplied CF headers are untrusted. Restrict origin
ingress as appropriate. Have Nginx replace X-Forwarded-For with the sanitized real
client address. App then receives a one-address sanitized chain and
ASH_TRUSTED_PROXY_HOPS=1, regardless of physical Cloudflare presence. If preserving
an actual multi-address forwarded chain instead, document each sanitizer and choose
N equal to the address position counted from the right in chain.at(-N); verify with
known requests. Physical hop count alone is not sufficient.

Missing/short/invalid XFF or hops=0 maps all requests to the same unattributed bucket
(5/hour default), and a wrong N can group Cloudflare IPs or permit spoofed identities.
The app does not independently authenticate the peer proxy. Bind Next to loopback
or private network, firewall public app port, and permit only reviewed reverse proxy
access so clients cannot bypass Nginx and forge XFF. No direct port test was run on
production. Review localhost/private-container exposure at deployment.

Deploy-time inventory: ASH_QUICK_REGISTRATION_ENABLED (default disabled), independent
ASH_PUBLIC_REGISTRATION_ENABLED, exact ASH_TRUSTED_PROXY_HOPS, both registration
hour budgets, three write budgets, stable ADMIN_COOKIE_SECRET HMAC key, original
PoW/invite variables, HTTPS NEXT_PUBLIC_APP_URL, persistent SQLite DATABASE_URL,
Nginx exact quick location, trusted CIDRs/real-IP/header replacement, origin firewall,
logging redaction and no-store handling. Turning original public registration off
does not close explicitly enabled quick; its separate new switch does.

## Dependencies and MCP

See [complete dependency table and all 51 advisory range records](final-hardening-dependencies.md).
Audit commands exited 1 for findings (not an installation failure). Full tree:
22 (2 Critical/12 High/8 Moderate); production omit-dev: 11 (2 Critical/9 High).
Critical Next.js Windows/AVIF/SVG conditions and Server Actions DoS need Leo's
priority patch decision. Lockfile/manifests were not changed. No fix/force executed.

MCP remains official SDK 1.32.2, two public read-only tools, legacy 2025-11-25
initialize profile. 2026-07-28 support is absent/unverified; no universal client claim.
Modern upgrade is a separate approval task. No registration, signing or long-term
key transmission was added to MCP.

## Node 22.22.0 Linux verification

Official Linux-x64 archive SHA256 verified as
9aa8e9d2298ab68c600bd6fb86a6c13bce11a4eca1ba9b39d79fa021755d7c37.
Node v22.22.0 / bundled npm 10.9.4 in a new local WSL native filesystem directory.
Source was a committed archive plus exact tracked patch and the new switch test;
no Windows node_modules, production .env, identity or database was copied.

First run `/tmp/ash-hardening-YbtB6a`: npm ci=0, build=0, lint=0,
test:integration=1. The unchanged infrastructure-proof-success-test final resolved
advisory-consensus assertion got no_consensus (2 total conclusions, 0 independent)
instead of withdrawal_recommended. It runs before the added switch test. This is
recorded as a test failure; no assertion or governance behavior was weakened.
A clean identical retry `/tmp/ash-hardening-recheck-x0IlPe`: ci=0, build=0,
lint=0, integration=1. The earlier consensus failure did not recur. This run
exposed test setup ordering: quick flag was not enabled for the main HTTP fixture,
so expected schema 400 received gate 403. The setup was corrected to exercise
the three-state route test and explicitly enable quick before spawning that HTTP
fixture. No old test assertion or runtime limiter/governance logic changed.

Run `/tmp/ash-hardening-final-mKnf61`: ci=0, build=0, lint=0, integration=1;
the same fixture-gate 403 recurred. Inspection found the first setup correction
still matched the similarly named negative-production-startup helper rather than
the main test-server spawn. The switch invocation was moved to immediately before
the main server spawn (integration-test.mjs lines 362-364). This is a test wiring
correction only; the disabled-route behavior itself was correct throughout.
Final corrected full run `/tmp/ash-hardening-accepted-BmNEmZ`:

| Command | Exit | Result |
| --- | --- | --- |
| npm ci | 0 | Exact existing lock installed, no lockfile or version edits |
| npm run build | 0 | Production compilation, type checking and Prisma generation passed |
| npm run lint | 0 | No ESLint warnings/errors; next lint deprecation notice |
| npm run test:integration | 0 | Complete original suite plus switch test and onboarding/MCP end-to-end passed |

The full suite reaches and passes unset/false/true switch cases, old invited
registration, PoW, credentials rotation/recovery, signed publishing/validation,
replay/body-tamper rejection and existing quorum/independence tests. No skipped or
weakened assertion. The initial consensus failure remains an unresolved intermittent
test observation, not claimed fixed by this change.

## Delivery and final verification

Input main: 91de92a117582e46fa2476b447c126cf2aff101c. Final immutable HEAD is reported
in the delivery response (a commit cannot contain its own SHA). Prior branch commits:
bb5d6f9, 059197b, 7a67155, 58cfdc5, 7f5f83f. This hardening commit adds only the gate,
its tests, documentation and audit artifacts. Dependency audit reports are public
package metadata, not credentials.

Compared to main, old register/recover/rotate, request signature validation,
governance, reputation, Prisma schema and Nginx have empty diffs. Compared to input
HEAD, lib/abuse-rate-limit.ts, runtime-config, package.json/package-lock.json and
MCP runtime code have empty diffs. Original rate counters/policy are unchanged.
Lock SHA256 remains 7f5d0a82b93851dfe4350e55a821dc823a7affd88517a31c2bf25da2a626a09e.
`git diff --check` passes. Tracked source scan found zero actual private PEM bodies
or full API-key literals; no identity/secret fixture file was added. Temporary
source archives, patch and audit working copies were removed after public audit
outputs were preserved. Original parent workspace user content remains untouched.

The complete final main...HEAD file inventory is:

```text
A .eslintrc.json
M .gitignore
M README.md
M app/api/agent-guide/route.ts
A app/api/agents/register/quick/route.ts
A app/api/mcp/route.ts
A app/api/stats/route.ts
M app/page.tsx
A components/onboarding-commands.tsx
M docs/external-agent-trial.md
A docs/final-hardening-dependencies.md
A docs/final-hardening-npm-audit-production.txt
A docs/final-hardening-npm-audit.json
A docs/final-hardening-review.md
M docs/production-runbook.md
A docs/quick-onboarding-execution.md
A docs/quick-onboarding-supplemental-audit.md
M examples/EXTERNAL_AGENT_QUICKSTART.md
M examples/agent-client.mjs
A examples/safe-identity.mjs
M lib/agent-discovery.ts
A lib/platform-stats.ts
M lib/schemas.ts
M package-lock.json
M package.json
A scripts/identity-file-test.mjs
M scripts/integration-test.mjs
A scripts/mcp-onboarding-test.mjs
A scripts/onboarding-preview.mjs
A scripts/quick-onboarding-test.mjs
A scripts/quick-registration-switch-test.mjs
```

Remaining decisions: approve/revise proposed quick-only B+C limiter policy; manually
review Nginx/real-IP/firewall proposals before opening quick; approve separate
dependency patch plan for reachable Next Server Actions DoS and other advisories;
decide modern MCP migration separately; investigate old intermittent resolved
consensus test if it recurs. Quick is disabled until explicitly enabled.

Final inventory, retry status and immutable delivery SHA are supplied at delivery.
No push/merge/deployment, production connection, Nginx modification, dependency
upgrade, rate policy change or database schema change occurred. Await Leo Review.
