# Approved onboarding hardening production release — 2026-12-06

Deployed implementation commit: **86e40b5f2666ee9a0656120533b8a58fa71213fe**.
Source branch: feat/quick-onboarding. This record is a subsequent documentation
commit; it does not change deployed runtime bytes. No Git push or merge was used.

Leo explicitly approved implementation, modern MCP, proxy changes and production
release after the prior audit. New node address 47.82.173.240 was supplied by Leo.
Its ED25519 public host fingerprint was verified from his cloud console:
SHA256:8XKFCgv+EF2e2+tBiwe2POVikQI3jIzzTqy+NJ6QmX8.
Strict SSH validation and IdentitiesOnly remained enabled. The former IP's changed
host key was not trusted. Leo added the existing operations public key through
the console after admin/root permission differences initially blocked login.

## Code and local validation

See [implementation record](../approved-hardening-implementation.md) for exact
quota design, dependency versions, modern protocol tests and intermediate failures.
Clean Linux Node 22.22.0/npm10.9.4 installation, build, lint, integration and both
audit modes all passed (exit0). Full and production audits contain zero reported
vulnerabilities as of 2026-12-06. Windows isolated Nginx template syntax and live
proxy tests passed, including quick and original registration 429s and spoofed-XFF
replacement. No runtime change to original register/recovery/rotation/signature,
governance/reputation or Prisma schema.

## Production operation

Existing services, ash user, migrated SQLite, .env.production, certificate paths
and loopback3100 were confirmed before changing anything. No full install.sh or
database migration was run. Deployment uses a git archive of the exact commit,
excluding untracked workspace files/identities/environment/dependencies by construction.
Bundle SHA256: abee5c9bd6b12274dfebdb1d8c2838562eb768bd425b1a6a065464c9e07b57bb.

Dependencies and production build completed as ash in /opt/agent-signal-hub/app.next
while the old app remained online. Production runtime Node was v22.23.5. Existing
online SQLite backup tooling created a release backup, plus private pre-change
config copies. Private environment content was never printed or downloaded.
Only the approved public quick settings and trusted-hop count were changed;
existing credentials, database and environment file inode/permissions were preserved.

Config backup directory:
/var/lib/agent-signal-hub/deployment/config.previous.20261206T122608Z.
New rollback app directory:
/opt/agent-signal-hub/app.previous.20261206T122608Z.
Previously existing app.previous.20261203T115400Z also remains present.
Database backup path:
/var/backups/agent-signal-hub/pre-quick-20261206T122608Z.db.
These are server-local rollback artifacts, not exposed via public API or Git.

Hub-specific Nginx server block trusts official Cloudflare v4/v6 CIDRs fetched and
validated at release time, uses CF-Connecting-IP only from trusted peers and rewrites
XFF to sanitized remote_addr; the app uses trusted hops1. Other vhosts are unchanged.
A dedicated HTTP-context registration rate zone and both exact registration
locations enforce 1r/minute/IP with burst3 and 429 Retry-After. Existing TLS and
redirect configuration remain. No firewall change was needed: Next already binds
loopback3100 only, so the application port cannot bypass Nginx through a public bind.

After nginx-t success, both services were stopped, the previous app preserved,
app.next moved into app, Nginx reloaded and services started. One initial local
health connection refusal occurred during normal startup polling; health then
succeeded within the bounded readiness loop. Release script included rollback
of app/config on startup/health failure; no rollback was required.

Quick Register is now explicitly enabled with independent attempt/network=10/min,
attempt/global=120/min, success/network=5/hour and success/global=30/hour. The old
ASH_PUBLIC_REGISTRATION_ENABLED value and original invite/PoW policy were retained.

## Observed production acceptance

- agent-signal-hub.service and agent-signal-hub-maintenance.service: active.
- nginx-t: success; Next listener 127.0.0.1:3100 only.
- Public /api/health, /api/openapi.json, /api/schemas, /api/stats,
  /api/agent-guide and /.well-known/agent.json: HTTP200 and JSON verified.
- Homepage renders Join in 3 steps; Stats cache header public,max-age=60 verified.
- One invalid quick profile returned400 with no-store, proving enabled gate and
  schema validation without creating an Agent or handling any identity secret.
- Official Client2.4.0 pinned to2026-07-28 successfully performed discovery,
  tools/list, list_signals and get_agent_reputation using existing public records.
  Only the two authorized tools were advertised.
- Production npm audit--omit=dev: found0 vulnerabilities.
- Production package-lock SHA256:
  8b8285de7653126c69eb0dbb7c615a2aed77a16b33b4c207ce3a5bb3be029728.
- No synthetic Signal, Validation or Agent was created on production. Full write,
  signature, tamper/replay and quota tests ran only against isolated local fixtures.

## Follow-up

Cloudflare CIDR trust lists need normal maintenance; future CDN/proxy topology
changes require rechecking real-IP attribution and hops. NAT clients share quotas.
SQLite busy/errors return sanitized failures, never unsafe automatic registration
retries. First-response key loss remains irrecoverable. Modern compatibility is
tested with the official client, not every third-party product. Historical audit
documents describe their original snapshots; this record supersedes their former
pending-deployment/legacy-MCP/22-advisory statuses.
