// Runs the challenge's own conformance check.
import { spawn } from "node:child_process";
import { chownSync, existsSync } from "node:fs";
import { cp, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { CHROME } from "./visitor.js";
import { ROOT } from "./settings.js";

const NOBODY = 65534;

/**
 * @param {string} url
 * @param {{local?: boolean}} [options] A local site is checked with scripted answers only,
 *   so the check makes no real model request.
 * @returns {Promise<{passed: boolean, output: string}>}
 */
export async function runOfficialCheck(url, { local = false } = {}) {
  const home = await mkdtemp(path.join(os.tmpdir(), "nmp-check-"));
  let vendor = path.join(ROOT, "vendor/agentic-web");
  const isRoot = process.getuid?.() === 0;
  if (isRoot) {
    // The check runs as another user below, who may not be able to read this folder.
    await cp(vendor, path.join(home, "agentic-web"), { recursive: true });
    vendor = path.join(home, "agentic-web");
  }
  const args = [path.join(vendor, "conformance/check_site.mjs"), url];
  if (local) args.push("--local-site", "--scripted-only");
  if (CHROME) args.push("--chrome", CHROME);
  let command = process.execPath;
  // Chrome does not start for root with its sandbox on, so give up root for this process.
  if (isRoot) {
    if (!existsSync("/usr/bin/setpriv")) throw new Error("Run this as a user other than root.");
    chownSync(home, NOBODY, NOBODY);
    args.unshift(`--reuid=${NOBODY}`, `--regid=${NOBODY}`, "--clear-groups", process.execPath);
    command = "/usr/bin/setpriv";
  }
  try {
    return await new Promise((resolve, reject) => {
      const child = spawn(command, args, { cwd: home, env: { ...process.env, HOME: home, TMPDIR: home } });
      let output = "";
      child.stdout.on("data", (chunk) => { output += chunk; });
      child.stderr.on("data", (chunk) => { output += chunk; });
      child.once("error", reject);
      child.once("close", (code) => resolve({ passed: code === 0 && !/^FAIL\b/m.test(output), output }));
    });
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}
