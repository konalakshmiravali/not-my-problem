// Makes the gym's signing key for a target if it has none: npm run keys [-- --subdomain x]
import { keyFile, loadOrCreateKeys } from "./lib/keys.js";
import { targetFromArgs } from "./lib/settings.js";

const { target } = targetFromArgs();
const keys = await loadOrCreateKeys(target.name);
console.log(`Key ${keys.keyName} is in ${keyFile(target.name)}. Keep that file private.`);
