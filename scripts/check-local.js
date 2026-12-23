// Runs the official check on the local case site: npm run check:local
import { build } from "./lib/build.js";
import { loadOrCreateKeys } from "./lib/keys.js";
import { runOfficialCheck } from "./lib/official-check.js";
import { startServers } from "./lib/servers.js";
import { localTarget } from "./lib/settings.js";

const target = localTarget({ name: "check", portBase: 8821 });
await build(target, await loadOrCreateKeys(target.name));
const servers = await startServers(target);
try {
  const { passed, output } = await runOfficialCheck(target.origins.case, { local: true });
  console.log(output);
  process.exitCode = passed ? 0 : 1;
} finally {
  await servers.stop();
}
