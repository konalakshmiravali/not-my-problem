import { build } from "../../scripts/lib/build.js";
import { loadOrCreateKeys } from "../../scripts/lib/keys.js";
import { startServers } from "../../scripts/lib/servers.js";
import { localTarget } from "../../scripts/lib/settings.js";

export default async function setup(project) {
  const target = localTarget({ name: "test", portBase: 8901 });
  await build(target, await loadOrCreateKeys(target.name));
  const servers = await startServers(target);
  project.provide("origins", target.origins);
  return servers.stop;
}
