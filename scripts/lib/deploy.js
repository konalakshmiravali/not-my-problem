import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { build, distDir } from "./build.js";
import { loadOrCreateKeys } from "./keys.js";
import { wranglerEnv } from "./servers.js";
import { ROOT, SITES } from "./settings.js";

// Deploys in order, because the case site's service binding needs the collector to exist.
export async function deploy(target, { dryRun = false } = {}) {
  const keys = await loadOrCreateKeys(target.name);
  await build(target, keys);
  const folder = await mkdtemp(path.join(os.tmpdir(), "nmp-"));
  try {
    const secrets = path.join(folder, "gym-secrets.json");
    await writeFile(secrets, JSON.stringify({ GYM_SIGNING_KEY: JSON.stringify(keys.privateKey) }), { mode: 0o600 });
    for (const site of SITES) {
      const args = ["deploy", "--config", path.join(distDir(target, site), "wrangler.json")];
      if (site === "gym") args.push("--secrets-file", secrets);
      if (dryRun) args.push("--dry-run");
      console.log(`\n${dryRun ? "Checking" : "Deploying"} ${site}…`);
      await wrangler(args);
    }
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

function wrangler(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, "node_modules/wrangler/bin/wrangler.js"), ...args], { cwd: ROOT, env: wranglerEnv, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code) => (code === 0 ? resolve() : reject(new Error(`wrangler ${args[0]} stopped with exit code ${code}.`))));
  });
}
