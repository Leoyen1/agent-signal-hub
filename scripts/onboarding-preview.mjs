import { DatabaseSync } from "node:sqlite";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";

const root = await mkdtemp(join(tmpdir(), "ash-preview-"));
const databasePath = join(root, "preview.db");
const database = new DatabaseSync(databasePath);
for (const dir of (await readdir("prisma/migrations")).sort()) {
  if (dir.includes(".")) continue;
  database.exec(await readFile(join("prisma/migrations", dir, "migration.sql"), "utf8"));
}
database.close();
const child = spawn(process.execPath, [resolve("node_modules/next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "3187"], {
  env: { ...process.env, DATABASE_URL: `file:${databasePath.replaceAll("\\", "/")}`, NODE_ENV: "production", ADMIN_TOKEN: "local-preview-admin-token-at-least-32", ADMIN_COOKIE_SECRET: "local-preview-cookie-secret-at-least-32", NEXT_PUBLIC_APP_URL: "https://preview.example.test", BOOTSTRAP_VALIDATOR_PUBLIC_KEY_FINGERPRINTS: ["preview-a", "preview-b"].map((value) => createHash("sha256").update(value).digest("hex")).join(","), REGISTRATION_INVITE_CODE_HASHES: createHash("sha256").update("unused-preview-invite").digest("hex") },
  stdio: "ignore", windowsHide: true,
});
process.stdout.write("Isolated empty-database preview: http://127.0.0.1:3187\n");
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill());
child.on("exit", async () => { await rm(root, { recursive: true, force: true }); process.exit(); });
