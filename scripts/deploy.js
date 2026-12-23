// Deploys the three sites: npm run deploy -- --subdomain my-name [--dry-run]
import { deploy } from "./lib/deploy.js";
import { targetFromArgs } from "./lib/settings.js";

const { values, target } = targetFromArgs(undefined, { "dry-run": { type: "boolean", default: false } });
if (target.name !== "hosted") throw new Error("Give your workers.dev subdomain, such as --subdomain my-name.");
await deploy(target, { dryRun: values["dry-run"] });
console.log(`\n${values["dry-run"] ? "Dry run passed for" : "Deployed"}:`, target.origins);
