# Approved hardening implementation — 2026-12-06

Leo approved implementation of the proposed independent Quick Register limits,
dependency remediation, modern MCP, Nginx changes and controlled deployment after
the final review. This supersedes the earlier audit-only/no-deployment scope for
these items. Implementation stays on feat/quick-onboarding; no unrelated Scout work.

## Quick-only limits

The original enforceRegistrationRateLimit and old registration route remain unchanged.
Four new scope names use existing AbuseRateWindow storage, without migration:
quick_attempt_network/global (minute), quick_success_network/global (hour).
Defaults are 10/120 attempts and 5/30 successful registrations. Both network and
global reservations use conditional updateMany(count < limit) in one SQLite write
transaction. Failure rolls back all reservations, so a blocked network does not
spend global capacity. Fixed windows and Retry-After remain explicit. Successful
capacity and Agent insertion commit in the same transaction; key generation is
outside that short transaction. Invalid JSON/schema consumes attempts only.
Committed registrations count even if their response is lost; the CLI never retries
registration automatically. Unexpected database failures are sanitized, not retried
after an uncertain commit. Body bytes are capped at 64KiB before JSON/Zod parsing.
The independent enable switch remains fail-closed and is checked before all work.

Tests exercise invalid/oversized requests, unchanged legacy namespaces, network
rejection with no global spend, concurrent global capacity of two (exactly two
Agents created), failed transaction rollback and existing signed onboarding flow.
The shared-NAT identity remains a network proxy, not a real-world controller.

## Dependency remediation

Before: 22 affected package nodes (2 Critical/12 High/8 Moderate); production 11.
After: npm audit and npm audit --omit=dev both exit 0, zero advisories as queried
on 2026-12-06. This records registry results, not a promise of future vulnerability
absence. No npm audit fix --force was used.

| Component | Result |
| --- | --- |
| Next / eslint-config-next | 15.5.29 patched maintenance line |
| Zod | 4.6.7; full original schema and integration regressions passed |
| MCP server/client | Official split packages 2.4.0, client is dev-only |
| Prisma/client | Retained 6.19.3, schema unchanged |
| Prisma config transitive overrides | deepmerge-ts 8.0.2, effect 3.22.6 |
| PostCSS | 8.5.34 unified for root and Next with override referencing direct version |
| Sharp | 0.35.6 resolved through updated Next supported range |
| React | 19.3.1 within original React 19 range |

Remaining compatible transitive ranges refreshed through npm update. Overrides
require continued regression testing when their parents change; Prisma config,
client generation, isolated migration loading and all operations regressions pass.
cross-spawn's production SDK-client path was removed with the old SDK package;
the remaining tooling copies resolve without reported advisories. Prior audit
files remain historical evidence rather than being overwritten.

## Modern MCP

Official @modelcontextprotocol/server 2.4.0 createMcpHandler owns modern request
classification, mandatory metadata/headers, discovery, negotiation and errors.
No handwritten version shim. The same two-tool factory serves modern 2026-07-28
and SDK stateless legacy fallback. No register/publish tool or private-key input.
Official client 2.4.0 pinned to 2026-07-28 tests discovery and actual calls;
legacy initialize is tested separately. Tests cover malformed tool input, missing
tools, unknown Agent, mismatched header/body protocol versions, invalid Origin,
GET/DELETE rejection and public-only results. No universal desktop-client claim.

## Proxy changes

Repository Nginx template adds the exact quick path with the existing 1r/minute,
burst3 registration edge zone, safe forwarded-header replacement and timeouts.
Both registration routes share that edge zone but not application quota scopes.
Local Nginx syntax and live proxy tests passed, including quick 429 and Retry-After,
old registration 429, read/write limits and spoofed XFF replacement. Actual production
real-IP topology/firewall checks are required before quick is explicitly enabled.

## Validation

Full clean Linux Node v22.22.0 (archive hash verified) / npm 10.9.4 validation
snapshot ran in local WSL at /tmp/ash-approved-validation-vdulyb:

| Command | Exit |
| --- | --- |
| npm ci | 0 |
| npm run build | 0 |
| npm run lint | 0 |
| npm run test:integration | 0 |
| npm audit --json | 0 (zero vulnerabilities) |
| npm audit --omit=dev | 0 (zero vulnerabilities) |

Windows production build and original + added integration checks also passed.
Local Nginx template parser and edge integration tests passed using the available
isolated Nginx 1.28.0 binary; real server configuration still requires nginx -t.
Intermediate failures were an unsupported TS parameter property in a new helper
(rewritten to erasable field syntax), old SDK imports/legacy client test setup,
and updated SDK error semantics. Runtime auth/governance assertions were not
weakened. An archive+patch Linux setup failed on Windows line endings; corrected
verification used actual file bytes in an isolated tar snapshot instead.

Original registration, recovery/rotation, signing verification, governance,
reputation and prisma/schema.prisma retain empty diffs against main. No stored
Agent credential or reputation was changed by local tests. No secrets in commits.

## Deployment handoff status

Update: [production release and acceptance completed](releases/2026-12-06-quick-onboarding-production.md).
The paragraphs below preserve the initial access-blocked handoff history.

Production destination corrected by Leo from 8.220.204.171 to 47.82.173.240.
New ED25519 host fingerprint was verified against Leo's console observation:
SHA256:8XKFCgv+EF2e2+tBiwe2POVikQI3jIzzTqy+NJ6QmX8.
Strict SSH checking is retained. Old server's host key mismatch was not bypassed.
The new server has not yet accepted the existing operations public key; console
shows admin rather than root, and earlier /root key edits failed with permission
denied. No SSH login or server modification succeeded at this point. Leo is adding
the operations public key with sudo. Production release is pending access and
read-only inspection of migrated services, persistent .env/SQLite and rollback paths.
No production credentials have been read or printed.
