# Supplemental review — 2026-12-06

Reviewer: Codex for Leo. Scope: verification and documentation only.
Branch: `feat/quick-onboarding`. Tested implementation HEAD:
`58cfdc5f7c65840acaff90304e9c8f384cd0df10`.
Comparison main: `91de92a117582e46fa2476b447c126cf2aff101c`.
The final delivery HEAD is the supplemental-record commit containing this file
(obtain the immutable SHA with `git rev-parse feat/quick-onboarding`).

## 1. Complete Node 22 Linux validation

An exact `git archive HEAD` snapshot was unpacked into a new local WSL Linux
directory, without the Windows node_modules, .env, database or untracked files.
Windows worktree metadata contains Windows absolute paths, so Linux git archive
could not follow it; exporting with Windows Git before unpacking resolved that
test setup issue without source changes.

Runtime: official Node **v22.22.0 linux-x64**, bundled npm **10.9.4**.
Archive: https://nodejs.org/dist/v22.22.0/node-v22.22.0-linux-x64.tar.xz
SHA256 verified before extraction:
`9aa8e9d2298ab68c600bd6fb86a6c13bce11a4eca1ba9b39d79fa021755d7c37`.
Snapshot/log directory: `/tmp/ash-node22-audit-1BGWkf` in the local WSL run.
Each command ran sequentially inside its Linux repo with the Linux Node runtime
first on PATH; each stdout/stderr log was retained separately during the run.

| Command | Exit | Result |
| --- | --- | --- |
| `npm ci` | 0 | Lockfile installation completed, no dependency changes |
| `npm run build` | 0 | Prisma client generation, Next production build and type checks passed |
| `npm run lint` | 0 | No ESLint warnings or errors; next lint deprecation notice only |
| `npm run test:integration` | 0 | Full suite passed, including quick onboarding and official MCP client tests |

`npm ci` reported 22 dependency advisories (8 moderate, 12 high, 2 critical).
These are installer audit totals, not a reachability assessment. No audit fix,
upgrade, package.json or lockfile mutation was performed in this review.

## 2. MCP compatibility decision

**The current server is a legacy initialize-profile server, not a verified
2026-07-28 MCP server.** Streamable HTTP statelessness does not by itself establish
modern MCP compatibility. The earlier report's protocol success claims apply to
the installed 2025-era SDK/client pair only.

Official source inspected on the review date:
https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/schema/2026-07-28/schema.ts
(raw retrieval succeeded). It declares LATEST_PROTOCOL_VERSION=2026-07-28,
mandatory `server/discover` with DiscoverResult.supportedVersions and capabilities,
and per-request `_meta` protocolVersion/clientCapabilities. HTTP version headers
must match request metadata. A guessed lifecycle documentation URL returned 404;
the conclusion here uses the successfully retrieved official schema and SDK code.

Pinned SDK: **@modelcontextprotocol/sdk 1.32.2**, unchanged. Installed evidence:

- `dist/esm/types.js`: latest `2025-11-25`; supported versions are 2025-11-25,
  2025-06-18, 2025-03-26, 2024-11-05 and 2024-10-07.
- `dist/esm/server/index.js`: registers initialize/initialized; unsupported
  requested initialize version falls back to the SDK latest version.
- `dist/esm/server/webStandardStreamableHttp.js`: rejects unsupported HTTP
  protocol headers with HTTP 400 / JSON-RPC -32000.

Direct local probes of the existing Route Handler (no database access required):

| Request | Observed result |
| --- | --- |
| `server/discover`, header 2026-07-28 and modern request metadata | HTTP 400, -32000 unsupported protocol version |
| `server/discover`, header 2025-11-25 | HTTP 200 envelope, JSON-RPC -32601 Method not found |
| initialize requesting 2026-07-28, without version header | HTTP 200, negotiated result.protocolVersion=2025-11-25 |

Target-client conclusion:

- Official SDK 1.32.2 Client/StreamableHTTPClientTransport: integration tested.
- Clients that explicitly accept legacy initialize + 2025-11-25: compatible at
  that profile, subject to each client's transport/configuration behavior.
- Clients requiring 2026-07-28 server/discover or modern per-request semantics:
  **incompatible** with the current implementation.
- No blanket compatibility claim for named desktop products was made or tested.

Recommendation for Leo: retain the current implementation for legacy clients only
if that profile is acceptable; require explicit approval for a separate official
modern SDK migration and modern-client matrix before advertising 2026-07-28 support.
Do not add a handwritten discovery shim or simply append a version string. Modern
metadata, discovery, error semantics and tool calls need end-to-end coverage together.
No dependency upgrade or architecture change was made. No MCP writes or private-key
arguments exist.

## 3. Public registration deployment review

Evidence: `lib/abuse-rate-limit.ts`, quick/original register routes,
`lib/runtime-config.ts`, `deploy/nginx/agent-signal-hub.conf` (repository only).

The two registration endpoints share SQLite fixed-hour counters. Defaults are
REGISTRATION_GLOBAL_LIMIT_PER_HOUR=30 and REGISTRATION_NETWORK_LIMIT_PER_HOUR=5.
The global counter increments first; a network-denied request has already consumed
global quota. Exceeded counters continue incrementing. Fixed windows reset on hour
boundaries, so boundary bursts can approach two windows' allowance. Retry-After
reports seconds to the next window. Multiple networks can exhaust the shared
global budget and prevent legitimate old and quick registrations.

Quick Register consumes its budgets before parsing/validating the request; malformed
and forbidden-field requests also consume capacity. The old endpoint checks profile,
PoW and invitation before consuming its budget. Thus public quick access adds an
inexpensive path to shared quota exhaustion even while the old route is invited.

ASH_TRUSTED_PROXY_HOPS defaults to 0. With 0, every request shares
`network:unattributed` (effectively 5/hour collectively by default). With positive N,
the code selects X-Forwarded-For.split(',').at(-N); it does not verify proxy source
IP itself. Missing, short or invalid chains also fall into the shared unattributed
bucket. A wrong N may select a proxy address (many users collide) or attacker-supplied
address (network buckets can be spoofed). Direct upstream access must therefore be
blocked and the reviewed proxy chain must replace/sanitize headers.

With Cloudflare -> Nginx -> app, blindly forwarding Nginx $remote_addr can identify
a Cloudflare edge, not the visitor. Visitor attribution requires a reviewed trusted
proxy/real-IP configuration; do not trust arbitrary CF or forwarded headers.
The repo's replacement-XFF single-proxy example corresponds to hops=1 only when
$remote_addr actually represents the intended client network identity.

The Nginx template uses an exact `/api/agents/register` location with its dedicated
1r/min registration limit. `/api/agents/register/quick` misses that exact location
and uses generic write limiting (2r/s, burst 20). Application quotas still apply,
but the dedicated edge registration protection does not automatically cover quick.

Production startup applies stricter proxy/limit validation only when
ASH_PUBLIC_REGISTRATION_ENABLED=true. Quick Register is available regardless of
that flag, so false does not close Quick Register or validate its proxy attribution.
The flag continues governing the original PoW/invitation path only.

Before deployment Leo must verify (no values read from production in this review):

| Item | Required check |
| --- | --- |
| REGISTRATION_GLOBAL_LIMIT_PER_HOUR | Explicit capacity and shared old/quick exhaustion acceptance; monitor 429s |
| REGISTRATION_NETWORK_LIMIT_PER_HOUR | Budget appropriate for NAT/shared networks and client acquisition |
| ASH_TRUSTED_PROXY_HOPS | Exact reviewed chain length; test missing/invalid/spoofed forwarded headers |
| Proxy/Cloudflare real-IP and firewall | Trust only actual upstream proxies, sanitize XFF, block public app port |
| Quick route edge policy | Confirm deliberate coverage of dedicated registration protection, body limits and abuse response |
| ASH_PUBLIC_REGISTRATION_ENABLED | Understand it does not disable the new Quick Register endpoint |
| REGISTRATION_POW_DIFFICULTY / REGISTRATION_INVITE_CODE_HASHES | Preserve original registration policy; neither protects Quick Register |
| ADMIN_COOKIE_SECRET | Strong stable secret for HMAC counter keys; rotation changes network counter keys |
| DATABASE_URL / process topology | One persistent writable SQLite volume and supported single-node topology |
| NEXT_PUBLIC_APP_URL / HTTPS | Correct public origin/TLS, MCP Origin behavior, no caching or response logging of quick identity materials |
| AGENT_WRITE_GLOBAL/NETWORK/AGENT_LIMIT_PER_MINUTE | Existing write budgets and attribution, plus 5 Signals/Agent/minute unchanged |

Rate-limit helper values are clamped separately from startup checks; absent or
malformed values can silently use defaults, and private mode skips public-mode
range checks. Explicit configuration review is required rather than relying on
successful startup alone. This report changes no limiter or deployment configuration.

## 4. Delivery inventory

Main comparison is the local `main` at 91de92a, equal to origin/main as last fetched.
No fetch/push/merge or production operation was performed in this supplemental review.
Implementation commits: bb5d6f9, 059197b, 7a67155, 58cfdc5.
Supplemental commit modifies audit documentation only.

The self-containing final commit SHA is supplied in the delivery response; it
cannot be embedded in its own committed file.

Complete changed-file inventory relative to main (25 files including this report):

```text
.eslintrc.json
.gitignore
README.md
app/api/agent-guide/route.ts
app/api/agents/register/quick/route.ts
app/api/mcp/route.ts
app/api/stats/route.ts
app/page.tsx
components/onboarding-commands.tsx
docs/external-agent-trial.md
docs/quick-onboarding-execution.md
docs/quick-onboarding-supplemental-audit.md
examples/EXTERNAL_AGENT_QUICKSTART.md
examples/agent-client.mjs
examples/safe-identity.mjs
lib/agent-discovery.ts
lib/platform-stats.ts
lib/schemas.ts
package-lock.json
package.json
scripts/identity-file-test.mjs
scripts/integration-test.mjs
scripts/mcp-onboarding-test.mjs
scripts/onboarding-preview.mjs
scripts/quick-onboarding-test.mjs
```

Implementation-only diff stat at tested HEAD: 24 files changed, 1683 insertions(+),
37 deletions(-). This audit adds one Markdown file; exact final stat is supplied
by `git diff --stat main HEAD` in the delivery response.

Final checks: `git diff --check` passed. The source snapshot tar created for WSL
was deleted; it contained committed source only. No test identity files were
tracked or added. Tracked source scan found zero private PEM bodies. A broad
`ash_...` API-key pattern matched one existing test status label beginning
`stable_hash_idempotent...`; inspection confirmed a substring false positive,
not a credential. No literal API key was identified. Runtime field names/exports
remain expected source references.
No functional source, package manifest or lockfile changed in this review.
The branch is committed clean at delivery (original parent workspace still retains
its user-owned untracked content). No push, merge, deployment, production login,
production configuration operation or production database connection occurred.
Await Leo Review; a modern SDK upgrade requires explicit approval.
