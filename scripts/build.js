// Builds all three sites: npm run build [-- --subdomain x]
import { build } from "./lib/build.js";
import { loadOrCreateKeys } from "./lib/keys.js";
import { targetFromArgs } from "./lib/settings.js";

const { target } = targetFromArgs();
await build(target, await loadOrCreateKeys(target.name));
console.log(`Built dist/${target.name} for:`, target.origins);
