import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkIdentityTarget, saveNewIdentity } from "../examples/safe-identity.mjs";

const root = await mkdtemp(join(tmpdir(), "ash-identity-test-"));
try {
  const target = join(root, "agent.json");
  const winners = await Promise.allSettled([saveNewIdentity(target, { fixture: 1 }), saveNewIdentity(target, { fixture: 2 })]);
  assert.equal(winners.filter((item) => item.status === "fulfilled").length, 1);
  assert.ok([1, 2].includes(JSON.parse(await readFile(target, "utf8")).fixture));
  await assert.rejects(checkIdentityTarget(target));
  if (process.platform !== "win32") {
    assert.equal((await stat(target)).mode & 0o777, 0o600);
    const redirected = join(root, "redirected");
    await symlink(root, redirected);
    await assert.rejects(saveNewIdentity(join(redirected, "new.json"), {}));
    const redirectedFile = join(root, "redirected.json");
    await symlink(target, redirectedFile);
    await assert.rejects(saveNewIdentity(redirectedFile, {}));
  }
  process.stdout.write(`identity atomic no-overwrite/race test passed; platform=${process.platform}; node=${process.version}\n`);
} finally { await rm(root, { recursive: true, force: true }); }
