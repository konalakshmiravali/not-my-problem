// Where each site lives. Partner URLs, allowed peers and bridge callers are all built
// from these origins, because the network file format has no variables.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const SITES = ["collector", "gym", "case"]; // deploy order: later sites refer to earlier ones
export const COMPATIBILITY_DATE = "2026-12-01";

export function workerName(site) {
  return `nmp-${site}`;
}

// The case site uses another host name than its partners, so the runtime's local key
// cookie never reaches them.
export function localTarget({ name = "local", portBase = Number(process.env.NMP_PORT_BASE || 8801) } = {}) {
  return {
    name,
    ports: { case: portBase, gym: portBase + 1, collector: portBase + 2 },
    hosts: { case: "127.0.0.1", gym: "localhost", collector: "localhost" },
    origins: {
      case: `http://127.0.0.1:${portBase}`,
      gym: `http://localhost:${portBase + 1}`,
      collector: `http://localhost:${portBase + 2}`,
    },
  };
}

export function hostedTarget(subdomain) {
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(subdomain || "")) {
    throw new Error("Give your workers.dev subdomain, such as --subdomain my-name for my-name.workers.dev.");
  }
  const origins = {};
  for (const site of SITES) origins[site] = `https://${workerName(site)}.${subdomain}.workers.dev`;
  return { name: "hosted", origins };
}

export function targetFromArgs(args = process.argv.slice(2), extra = {}) {
  const { values } = parseArgs({
    args,
    options: { subdomain: { type: "string" }, ...extra },
  });
  return { values, target: values.subdomain === undefined ? localTarget() : hostedTarget(values.subdomain) };
}
