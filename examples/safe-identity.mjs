import { constants } from "node:fs";
import { link, lstat, open, realpath, unlink } from "node:fs/promises";
import { dirname, join, parse, resolve } from "node:path";
import { randomUUID } from "node:crypto";

export async function checkIdentityTarget(path) {
  const target = resolve(path);
  const parent = dirname(target);
  // Reject symlinks/junctions in every existing parent instead of silently
  // following a redirected identity path. Parent must already exist.
  let current = parse(parent).root;
  for (const part of parent.slice(current.length).split(/[\\/]/).filter(Boolean)) {
    current = join(current, part);
    const info = await lstat(current);
    if (info.isSymbolicLink() || !info.isDirectory()) throw new Error("Identity parent must be an existing directory without symlinks");
  }
  try {
    await lstat(target);
  } catch (error) {
    if (error.code === "ENOENT") return { target, parent: await realpath(parent) };
    throw error;
  }
  throw new Error("Identity file already exists; refusing to overwrite");
}

export async function saveNewIdentity(path, identity) {
  const checked = await checkIdentityTarget(path);
  const temporary = join(checked.parent, `.ash-identity-${randomUUID()}.tmp`);
  let handle;
  try {
    handle = await open(temporary, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0), 0o600);
    await handle.writeFile(JSON.stringify(identity, null, 2) + "\n", "utf8");
    await handle.sync();
    await handle.close();
    handle = undefined;
    await checkIdentityTarget(path);
    // Atomic no-replace publication: rename() can overwrite a racing target.
    // An exclusive hard link publishes complete bytes and fails on EEXIST.
    await link(temporary, checked.target);
  } finally {
    await handle?.close();
    await unlink(temporary).catch(() => undefined);
  }
}
