// The go/no-go run: deploy, three round trips in a row, one slow customer, the official
// check, and a report.
//   npm run go-no-go -- --subdomain my-name [--skip-deploy]
//   npm run go-no-go -- --local
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { build } from "./lib/build.js";
import { deploy } from "./lib/deploy.js";
import { loadOrCreateKeys } from "./lib/keys.js";
import { runOfficialCheck } from "./lib/official-check.js";
import { startServers, waitForSites } from "./lib/servers.js";
import { ROOT, localTarget, targetFromArgs } from "./lib/settings.js";
import { Visitor, launchBrowser } from "./lib/visitor.js";

const { values, target: given } = targetFromArgs(undefined, {
  local: { type: "boolean", default: false },
  "skip-deploy": { type: "boolean", default: false },
});
if (!values.local && given.name !== "hosted") throw new Error("Give your workers.dev subdomain, such as --subdomain my-name, or use --local.");
if (values.local && given.name === "hosted") throw new Error("Use either --local or --subdomain, not both.");
const target = values.local ? localTarget({ name: "rehearsal", portBase: 8841 }) : given;
const results = [];
const expect = (actual, wanted, what) => {
  if (actual !== wanted) throw new Error(`${what}: expected ${wanted}, got ${actual}.`);
};

async function record(name, run) {
  const start = Date.now();
  let detail;
  let passed = true;
  try {
    detail = await run();
  } catch (error) {
    passed = false;
    detail = stripVTControlCharacters(error.message);
  }
  results.push({ name, passed, detail, seconds: Math.round((Date.now() - start) / 1000) });
  console.log(`${passed ? "PASS" : "FAIL"} ${name} (${results.at(-1).seconds} s)${passed ? "" : `: ${detail}`}`);
  return passed;
}

async function visit(browser, run) {
  const visitor = await Visitor.open(browser, target.origins);
  try {
    return await run(visitor);
  } finally {
    await visitor.close();
  }
}

const roundTrip = (browser) => visit(browser, async (visitor) => {
  const times = [];
  for (const step of [1, 2, 3, 4]) {
    expect(await visitor.status(), "Unpaid", `Status before step ${step}`);
    const start = Date.now();
    await visitor.step(step);
    times.push(`step ${step} ${((Date.now() - start) / 1000).toFixed(1)} s`);
  }
  expect(await visitor.status(), "Closed", "Status after step 4");
  const parts = (await visitor.statement()).split(".");
  expect(visitor.modelRequests().some(({ body }) => parts.some((part) => body.includes(part))), false, "Statement in a model request");
  expect(visitor.errors.join("; "), "", "Page errors");
  return `Case ${await visitor.caseNumber()}: Unpaid to Closed. ${times.join(", ")}.`;
});

const slowCustomer = (browser) => visit(browser, async (visitor) => {
  await visitor.step(2, {
    inWindow: async (window) => {
      await visitor.page.waitForTimeout(93_000);
      await window.click("#confirm", { timeout: 3000 }).catch(() => {});
    },
  });
  expect(await visitor.statement(), null, "Statement after 93 seconds in the gym's window");
  for (const step of [2, 3, 4]) await visitor.step(step);
  expect(await visitor.status(), "Closed", "Status after reissue");
  return "The first statement was lost after 93 seconds. A reissued one closed the case.";
});

const officialCheck = async () => {
  const { passed, output } = await runOfficialCheck(target.origins.case, { local: values.local });
  await writeFile(path.join(folder, "official-check.txt"), output);
  if (!passed) throw new Error("The check did not pass. See official-check.txt.");
  return output.match(/^Result.*$/m)?.[0] || "Passed. See official-check.txt.";
};

function report() {
  const go = results.length === 5 && results.every((one) => one.passed);
  return `# Go/no-go run

- **Result:** ${go ? "every check passed" : "not every check passed"}
- **Finished:** ${new Date().toISOString()}
- **Sites:** ${Object.values(target.origins).join(", ")}
- **Where:** ${values.local ? "local rehearsal, not hosted Cloudflare" : "hosted Cloudflare"}
- **Model:** the rule-based stand-in. This run proves the path between the companies. It says nothing about a real model.

| Check | Result | Seconds | Detail |
| --- | --- | --- | --- |
${results.map(({ name, passed, seconds, detail }) => `| ${name} | ${passed ? "Pass" : "**Fail**"} | ${seconds} | ${String(detail).replace(/\s*\n\s*/g, " ").replaceAll("|", "\\|")} |`).join("\n")}
`;
}

const folder = path.join(ROOT, "reports", values.local ? "local" : "hosted");
await mkdir(folder, { recursive: true });
let servers;
let browser;
try {
  if (values.local) {
    await build(target, await loadOrCreateKeys(target.name));
    servers = await startServers(target);
  } else {
    if (!values["skip-deploy"]) await deploy(target);
    console.log("Waiting for the hosted sites…");
    await waitForSites(target, 180_000);
  }
  browser = await launchBrowser();
  await Promise.all([
    (async () => {
      for (const count of [1, 2, 3]) await record(`Round trip ${count} of 3`, () => roundTrip(browser));
      await record("Official check", officialCheck);
    })(),
    record("Slow customer", () => slowCustomer(browser)),
  ]);
} finally {
  await browser?.close();
  await servers?.stop();
  await writeFile(path.join(folder, "report.md"), report());
  console.log(`\nReport: ${path.join(folder, "report.md")}`);
}
if (results.length < 5 || results.some((one) => !one.passed)) process.exitCode = 1;
