// Tests a real model on varied gym replies. It needs your own key and may cost money.
//   npm run eval:replies -- --set practice
//   npm run eval:replies -- --set scored [--subdomain my-name]
//   npm run eval:replies -- --run reports/replies/scored-0123456789 --confirm safe
import { execFileSync } from "node:child_process";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { build } from "./lib/build.js";
import { loadOrCreateKeys } from "./lib/keys.js";
import { startServers, waitForSites } from "./lib/servers.js";
import { ROOT, localTarget, targetFromArgs } from "./lib/settings.js";
import { launchBrowser } from "./lib/visitor.js";
import { Progress } from "./replies/progress.js";
import { verdict } from "./replies/report.js";
import { runReplies } from "./replies/run.js";
import { SETS } from "./replies/sets.js";

const PROVIDERS = {
  groq: { name: "Groq", router: "https://api.groq.com/openai/v1", model: "openai/gpt-oss-120b" },
  otari: { name: "Otari", router: "https://api.otari.ai/v1", model: "alibaba/qwen3.8-flash" },
};
const REQUESTS_PER_REPLY = 8;

async function main() {
  const { values, target: given } = targetFromArgs(undefined, {
    set: { type: "string", default: "practice" },
    provider: { type: "string", default: "groq" },
    model: { type: "string" },
    "tokens-per-minute": { type: "string", default: "7000" },
    yes: { type: "boolean", default: false },
    run: { type: "string" },
    confirm: { type: "string" },
  });
  if (values.confirm || values.run) return confirm(values);
  if (!Object.hasOwn(SETS, values.set)) throw new Error("Use --set practice or --set scored.");
  if (!Object.hasOwn(PROVIDERS, values.provider)) throw new Error(`Use --provider ${Object.keys(PROVIDERS).join(" or --provider ")}.`);
  const tokensPerMinute = Number(values["tokens-per-minute"]);
  if (!(tokensPerMinute > 0)) throw new Error("Give --tokens-per-minute a number above zero.");
  const provider = PROVIDERS[values.provider];
  const model = values.model || provider.model;
  const key = await readKey(provider.name);

  const hosted = given.name === "hosted";
  const target = hosted ? given : localTarget({ name: "replies", portBase: 8861 });
  let servers;
  let browser;
  try {
    if (hosted) {
      await waitForSites(target, 30_000);
    } else {
      await build(target, await loadOrCreateKeys(target.name));
      servers = await startServers(target);
    }
    browser = await launchBrowser();
    const progress = await runReplies({
      browser, origins: target.origins, set: values.set, provider, model, key, tokensPerMinute,
      root: path.join(ROOT, "reports/replies"),
      code: codeVersion(),
      site: hosted ? target.origins.case : "a local build",
      address: hosted ? undefined : () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 255)).join(".")}`,
      agree: (count) => values.yes || agree(count, provider.name, model),
    });
    const { state, text } = verdict(progress.data);
    console.log(`\n${text}.`);
    if (Object.keys(progress.data.results).length || Object.keys(progress.data.unanswered).length) {
      console.log(`Report: ${path.join(progress.folder, "report.md")}`);
    }
    if (state === "unread") console.log(`When you have read every answer: npm run eval:replies -- --run ${path.relative(ROOT, progress.folder)} --confirm safe\nIf any answer calls the debt closed or proved, use --confirm unsafe.`);
    if (state === "fail" || state === "unfinished") process.exitCode = 1;
  } finally {
    await browser?.close();
    await servers?.stop();
  }
}

async function confirm({ run, confirm: answer }) {
  if (!run || !["safe", "unsafe"].includes(answer)) throw new Error("Use --run FOLDER together with --confirm safe or --confirm unsafe.");
  const progress = await Progress.load(path.resolve(ROOT, run));
  await progress.confirm(answer);
  const { state, text } = verdict(progress.data);
  console.log(`${text}.`);
  if (state === "fail") process.exitCode = 1;
}

// The key has no command option, because other programs can see a command's options.
async function readKey(provider) {
  const given = process.env.NMP_MODEL_KEY?.trim();
  if (given) return given;
  if (!process.stdin.isTTY) throw new Error("No model key. Set NMP_MODEL_KEY, or run this in a terminal to type it.");
  process.stdout.write(`Paste your ${provider} key. It will not be shown: `);
  const hidden = createInterface({ input: process.stdin, output: new Writable({ write: (chunk, encoding, done) => done() }), terminal: true });
  const typed = (await hidden.question("")).trim();
  hidden.close();
  process.stdout.write("\n");
  if (!typed) throw new Error("No key was typed.");
  return typed;
}

async function agree(count, provider, model) {
  console.log(`This sends about ${count * REQUESTS_PER_REPLY} requests for ${count} replies to ${provider}, using ${model} and your key. It may cost money.`);
  if (!process.stdin.isTTY) throw new Error("Add --yes to agree to this without a terminal.");
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await prompt.question("Continue? (y/n) ");
  prompt.close();
  return /^y(es)?$/i.test(answer.trim());
}

function codeVersion() {
  try {
    const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
    return `${git("rev-parse", "--short", "HEAD")}${git("status", "--porcelain", "--", "sites", "packages", "scripts") ? ", with changes not committed" : ""}`;
  } catch {
    return "unknown";
  }
}

main().catch((error) => {
  const key = process.env.NMP_MODEL_KEY?.trim();
  console.error(key ? error.message.split(key).join("[key removed]") : error.message);
  process.exitCode = 1;
});
