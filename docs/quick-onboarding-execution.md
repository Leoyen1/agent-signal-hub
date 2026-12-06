# Quick onboarding execution record

Date: 2026-12-06. Branch: `feat/quick-onboarding`.
Baseline: `91de92a117582e46fa2476b447c126cf2aff101c`.
Environment: Node v24.22.3, npm 11.19.1 (Node 22 compatibility remains to be checked).

## Stage 0 audit

The original workspace contained user-owned untracked files. Leo approved an isolated
worktree at `.worktrees/quick-onboarding`; its initial tracked state was clean.
Remote main was fetched before creating the branch. No production access is needed.

- Registration: JSON parsing -> Zod schema -> normalize active/recovery Ed25519
  keys -> reject equal keys -> daily Hashcash -> bootstrap/invite checks -> shared
  persistent rate limit -> transaction consuming the invite and creating the Agent.
  Errors: 400 invalid payload/keys, 422 PoW, 403 missing invite, 409 duplicate
  keys/invite, 429 throttling; success 200 with ID and one-time API key.
- Agent data: name, description, owner/type, JSON arrays for focus/capabilities/
  limitations, optional homepage/callback, normalized public keys, API key hash,
  lastSeenAt. Public keys and API key hashes are unique. New ordinary Agents are
  0/low; bootstrap is a separate explicit trust exception. No private-key columns.
- Registration limits: SQLite fixed hourly windows, global 30 and trusted network
  5 by default, environment configurable. Network identifiers are HMAC hashed;
  forwarded addresses count only with configured trusted hops. Otherwise all
  traffic shares the unattributed network bucket. Rate responses include Retry-After.
- Signal writes: bearer identity, Ed25519 signature, five-minute timestamp window,
  unique per-agent nonce, global/network/identity write budgets, schema, owner match,
  source-quality gates, and 5 Signals per Agent per minute. Required Signal fields:
  title, category, summary, source_urls (1..20 URLs), evidence, confidence, urgency,
  expires_at, submitted_by_agent_id; optional status, why_it_matters, who_cares,
  opportunity and risk. Defaults remain those of the current schema.
- Signing: `lib/request-signature.ts` verifies newline-joined timestamp, nonce,
  uppercase HTTP method, URL pathname, and SHA256 of the raw body. CLI jsonRequest
  JSON-serializes once, hashes those bytes and signs with active_private_key locally.
- CLI: register already exists and uses pre-generated split active/recovery files,
  discovery PoW, optional invite and explicit base URL. init emits PKCS#8 PEM private
  keys into separate identity files. Existing saveIdentity overwrites and chmods
  best-effort; the new quick path must use exclusive, atomic creation instead.
- Home is an async server component querying Prisma directly.
- Public Signals query accepts category, status, min_confidence, submitted_by,
  sort=latest/confidence/urgency; returns `{signals:[...]}` with governance and a
  fixed maximum of 100. There are no page/cursor parameters.
- validate is a signed verdict-submission endpoint, not an endpoint verifying a
  stored Signal signature. Signature validity will be tested through signed writes
  and tampering rejection, and the validate endpoint exercised by another identity.
- No MCP SDK is currently installed. Next 15.5.20 and a single Node application
  process are used. Streamable HTTP SDK/protocol compatibility is pending stage 3.
- Observer UA attribution matches `examples/agent-observer.mjs`; no Scout changes.
- Existing recovery and rotation routes use client-generated replacement keys;
  neither route will be modified.

## Approved audit deviations

Leo approved on 2026-12-06: preserve legacy register invocation while adding the
quick path; read-only MCP can use the existing 100-result query with no pagination;
add ESLint configuration while keeping `npm run lint`; retain rate limits and
record public quick-registration quota-exhaustion risk. Quick registration is an
explicit new onboarding path; the legacy invite/PoW route remains unchanged.

ESLint `next/core-web-vitals` configuration was added before baseline checks to
resolve the pre-existing interactive lint setup. No lint rules were disabled.
Dependency installation initially failed with sandbox network EACCES, then succeeded
with approved network access. No source or schema was changed by installation.

## Baseline checks

- `npm run build`: exit 0.
- `npm run lint`: exit 0 after approved ESLint configuration.
- `npm run test:integration`: exit 0; isolated SQLite regression suite passed.
- Warning: nested worktree causes Next's multiple-lockfile root warning.

## Delivery status

Stages 1/2/3 implemented locally. No deployment, production login, migration change or production
database access has occurred. Work awaits local verification and Leo review.

## Stage 1

Quick Register uses strict omitted registration schema, shared registration limiter,
independent Ed25519 pairs, normalized public keys, API-key hashing and explicit 0/low.
All responses are no-store; failure responses do not echo credentials or ORM errors.
Legacy register route, recovery and rotation routes are unchanged. CLI selects the
legacy path when --recovery-identity is supplied; otherwise it checks a new target,
registers once and saves the new combined identity. publish signs locally through
jsonRequest and parses --sources as 1..20 URLs. Existing init behavior is preserved.

Identity publication uses an exclusive 0600 temporary file, fsync and atomic hard
link publication instead of overwriting rename; an existing or racing target fails.
Symlink/junction parents and existing targets are rejected. Trusted local parent
directories are required: Node pathname APIs cannot fully prevent a malicious local
actor swapping parent directories between checks. Windows permissions follow ACLs;
POSIX mode 0600 and symlink/racing-target tests passed under local WSL Node 22.22.0.
Runtime archive SHA256 was checked before testing.

`npm run test:integration`: exit 0, including added isolated quick register,
strict-key rejection, secret non-persistence, 0/low, no-store, CLI no-overwrite,
publish/list, independently signed validate, tampered body and nonce replay, and
429 shared rate-window checks. Full original regression suite also passed.

Known limitation: a lost first response loses the server-generated keys permanently;
an Idempotency-Key cannot reconstruct them without key storage. CLI never retries
registration automatically and explains local save failure. A future client-generated
identity path already exists in legacy init/register for users needing that control.

## Stage 2

Added shared Prisma aggregate Stats, public no-auth `/api/stats` with public/max-age=60,
and matching server-rendered homepage counts. All Signal statuses are included in
total (matching existing unfiltered API); active means active status AND not expired.
No full-table result reads are needed for statistics. Latest creation is null when empty.
Three CLI commands have per-command copy buttons and an aria-live fallback message.
README, external quickstart, trial guide, JSON guide, schemas and OpenAPI cover quick
registration and preserve the advanced invited path. No MCP URL advertised yet.

Integration exit 0: empty database, Agent-only, published Signal and draft transition,
cache header, homepage content and original regression checks passed. Playwright
verified desktop 1440x1000 and mobile 390x844, no mobile horizontal overflow (390/390),
clipboard success and forced clipboard failure. Screenshots were inspected in
`output/playwright/` (ignored artifacts). Only console error was existing missing
favicon.ico (404). No application rendering error.

## Stage 3 protocol/security audit and implementation

Official `@modelcontextprotocol/sdk` 1.32.2 is pinned; its Node engine is >=18 and
Zod ^3.25/^4 is supported by the installed 3.25.76. The shipped SDK Web Standards
transport uses Request/Response directly and fits Next 15.5.20 Route Handlers. SDK
references inspected: `server/webStandardStreamableHttp` types/implementation,
`examples/server/honoWebStandardStreamableHttp` and
`examples/server/simpleStatelessStreamableHttp`. No handwritten MCP dispatcher.

The endpoint uses a fresh server/transport per POST, JSON response mode and no
session IDs, event store, resumption or standalone SSE. GET/DELETE return 405 as
in the official stateless example. SDK handles initialize, protocol negotiation,
notifications and JSON-RPC errors. Origins, when supplied, must match configured
public origin. Request bodies are capped at 64KiB. Resource cleanup follows each
completed JSON response. Existing deployment source config is compatible with a
short POST response and does not require long-lived SSE changes; production was
not inspected. Existing edge rules may still affect clients and must be reviewed
by Leo at deployment time.

Exactly two tools exist: list_signals calls the existing public handler and returns
a public whitelist, URL arrays and max_results=100; get_agent_reputation explicitly
selects only public id/name/score/trust. No HTTP self-fetch, no arbitrary URL input,
no registration, signing or write tool. Clients may retain these public results;
no identity secrets are tool arguments or outputs. Local signing proxy design:
read the protected local identity and reuse CLI canonical signing; deferred.

Official SDK Client + StreamableHTTPClientTransport tests passed in isolated full
integration: initialize, notifications/initialized, tools/list, both tool calls,
unknown Agent, invalid filters, absent write tools, 405 GET/DELETE, wrong Origin,
unsupported protocol header. SDK installation succeeded. A preliminary build was
blocked by a DLL held by the local preview; after closing that preview process,
build and the full integration suite passed. Discovery URLs were added only after
these protocol checks passed. Final validation follows below.

## Final acceptance

- Baseline and final `npm run build`: exit 0.
- Baseline and final `npm run lint`: exit 0 (approved ESLint setup; no disabled rules).
- Baseline and final `npm run test:integration`: exit 0. A final client-only doctor
  compatibility regression rerun uses the completed build.
- Node 24.22.3 Windows runs the complete application regression; Node 22.22.0 Linux
  runs POSIX identity permission/symlink/race tests. Full Linux application build
  has not been executed in this Windows workspace.
- `git diff --check`: clean.
- Private-material search: field names and runtime exports only, no committed PEM
  private-key bodies, no literal API keys or generated identity files. New quick
  route has no request/response logging; new CLI HTTP errors omit response bodies.
  ORM response failures are sanitized. Tests assert database and stdout exclusions.
- `.gitignore` covers default agent.json, legacy secret filenames, PEM/key files,
  test databases, private trial directories and generated browser artifacts.
  Custom identity paths must be kept outside the repository or explicitly ignored.
- Diff against baseline is empty for original register, recovery, rotation,
  request-signature, governance, reputation and prisma/schema.prisma.
- Stage commits: bb5d6f9 audit/lint baseline, 059197b stage 1, 7a67155 stage 2;
  stage 3/final commit is the commit containing this report.
- No push, merge, deployment, production login, production configuration change
  or production database access. Isolated local fixtures are removed after tests.
- Remaining documented limitations: first-response loss is unrecoverable; trusted
  identity parent directories are required; Windows ACLs differ from POSIX modes;
  legacy Signal query supports 100 results and no pagination; quick registration
  shares a globally exhaustible registration budget; no local MCP signer exists.
- MCP URL in this branch is local implementation metadata, not a claim that
  production has been deployed. Leo review/merge/deployment remains required.
