// Runs the three local Workers.
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import path from "node:path";
import { distDir } from "./build.js";
import { ROOT, SITES } from "./settings.js";

const WRANGLER = path.join(ROOT, "node_modules/wrangler/bin/wrangler.js");
export const wranglerEnv = { ...process.env, WRANGLER_SEND_METRICS: "false", WRANGLER_HIDE_BANNER: "true" };

export async function startServers(target) {
  await assertPortsFree(target);
  // Wrangler finds service bindings by Worker name in a shared folder. Each run needs its
  // own, or its case site can reach the collector of another run on this computer.
  const registry = path.join(ROOT, "dist", target.name, "registry");
  const children = SITES.map((site) => {
    const dir = distDir(target, site);
    const child = spawn(process.execPath, [WRANGLER, "dev", "--port", target.ports[site], "--ip", target.hosts[site], "--inspector-port", target.ports[site] + 1000, "--show-interactive-dev-session=false"], {
      cwd: dir,
      env: { ...wranglerEnv, CI: "1", WRANGLER_REGISTRY_PATH: registry },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const log = createWriteStream(path.join(dir, "dev.log"));
    child.stdout.pipe(log);
    child.stderr.pipe(log);
    return child;
  });
  const stop = async () => {
    await Promise.all(children.map((child) => new Promise((resolve) => {
      if (child.exitCode !== null) return resolve();
      child.once("exit", resolve);
      child.kill("SIGTERM");
    })));
  };
  try {
    await waitForSites(target, 60_000);
  } catch (error) {
    await stop();
    throw error;
  }
  return { stop };
}

async function assertPortsFree(target) {
  for (const site of SITES) {
    const answered = await fetch(target.origins[site], { signal: AbortSignal.timeout(1000) }).then(() => true, () => false);
    if (answered) throw new Error(`Something already answers at ${target.origins[site]}. Stop it, or set NMP_PORT_BASE to another port.`);
  }
}

// Ready means the case site reaches the collector too.
export async function waitForSites(target, limitMs) {
  const end = Date.now() + limitMs;
  const urls = [`${target.origins.case}/api/requirements`, ...SITES.map((site) => `${target.origins[site]}/agent-manifest.json`)];
  let waiting = urls;
  while (waiting.length) {
    if (Date.now() > end) throw new Error(`No good answer in time from: ${waiting.join(", ")}`);
    const ok = await Promise.all(waiting.map((url) => fetch(url, { signal: AbortSignal.timeout(5000) }).then((r) => r.ok, () => false)));
    waiting = waiting.filter((_, i) => !ok[i]);
    if (waiting.length) await new Promise((resolve) => setTimeout(resolve, 300));
  }
}
