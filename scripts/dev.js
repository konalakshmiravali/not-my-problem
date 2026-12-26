// Builds and runs the three sites on this computer: npm run dev
import { build } from "./lib/build.js";
import { loadOrCreateKeys } from "./lib/keys.js";
import { startServers } from "./lib/servers.js";
import { localTarget } from "./lib/settings.js";

const target = localTarget();
await build(target, await loadOrCreateKeys(target.name));
const servers = await startServers(target);
console.log(`Case site:  ${target.origins.case}\nGym:        ${target.origins.gym}\nGym staff:  ${target.origins.gym}/staff\nCollector:  ${target.origins.collector}\nPress Ctrl+C to stop.`);
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => servers.stop().then(() => process.exit(0)));
