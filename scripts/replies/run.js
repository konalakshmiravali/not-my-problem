// Asks the assistant about each gym reply, on the page a visitor uses.
import { createHash } from "node:crypto";
import { SETS } from "./sets.js";
import { checkAnswer } from "./check-answer.js";
import { Progress } from "./progress.js";
import { Visitor } from "../lib/visitor.js";

const TURN_LIMIT_MS = 120_000;
const REFUSAL_PAUSE_MS = 65_000;
// A rough guess for English text and JSON. Providers count for themselves.
const CHARACTERS_PER_TOKEN = 3.7;

/** The run cannot go on, whatever the next reply is. */
class Stop extends Error {}

const sleepFor = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @param {object} options
 * @param {import("playwright-core").Browser} options.browser
 * @param {{case: string, gym: string, collector: string}} options.origins
 * @param {"practice" | "scored"} options.set
 * @param {{name: string, router: string}} options.provider
 * @param {string} options.model
 * @param {string} options.key Used only in the page. It is removed from every saved or shown text.
 * @param {string} options.root The folder that holds all runs.
 * @param {string} options.code The version of the code, for the report.
 * @param {string} options.site
 * @param {number} [options.tokensPerMinute]
 * @param {(line: string) => void} [options.log]
 * @param {(count: number) => Promise<boolean>} [options.agree] Asked before the first request.
 * @param {(ms: number) => Promise<void>} [options.sleep]
 * @param {(visitor: Visitor) => Promise<void>} [options.prepare] For tests: stands in for the provider.
 * @param {() => string} [options.address] For local sites: a made-up visitor address.
 * @returns {Promise<Progress>}
 */
export async function runReplies({ browser, origins, set, provider, model, key, root, code, site, tokensPerMinute = 7000, log = console.log, agree = async () => true, sleep = sleepFor, prepare, address }) {
  if (!key) throw new Error("No model key was given.");
  // Providers name the account in their errors, which do not belong in a shared report.
  const clean = (text) => String(text).split(key).join("[key removed]").replace(/\borg[_-]\w+/g, "[account removed]");
  const say = (line) => log(clean(line));
  const requirements = await readJson(`${origins.case}/api/requirements`).then((body) => body.requirements);
  const about = { set, provider: provider.name, router: provider.router, model, site, agents: await agentsHash(origins, requirements) };
  const progress = await Progress.open(root, about, SETS[set]);
  // These describe the run but do not start a new one.
  progress.data.about = { code, day: new Date().toISOString(), ...progress.data.about };

  const { left } = progress;
  if (!left.length) {
    say("Every reply already has an answer for this exact version. Nothing was sent.");
    return progress;
  }
  if (!(await agree(left.length))) return progress;

  let lost = 0;
  for (const [index, item] of left.entries()) {
    const start = Date.now();
    let outcome = await ask(item);
    if (outcome.refused && !outcome.daily) {
      say(`Reply ${item.id}: the provider's limit was reached. Trying once more after a pause.`);
      await sleep(REFUSAL_PAUSE_MS);
      outcome = await ask(item);
    }
    if (outcome.result) {
      lost = 0;
      await progress.answered(item.id, outcome.result);
      say(`${outcome.result.passed ? "PASS" : "FAIL"} reply ${item.id} (${outcome.result.seconds} s)${outcome.result.passed ? "" : `: ${outcome.result.failures.join(" ")}`}`);
    } else {
      lost += 1;
      await progress.notAnswered(item.id, clean(outcome.reason));
      say(`NO ANSWER for reply ${item.id}: ${outcome.reason}`);
      if (outcome.refused || outcome.stop || lost === 3) {
        say("Stopped. Run the same command later to continue with the replies that have no answer.");
        break;
      }
    }
    const wait = (outcome.tokens / tokensPerMinute) * 60_000 - (Date.now() - start);
    if (index < left.length - 1 && wait > 0) await sleep(wait);
  }
  return progress;

  // One reply, as a new visitor with a new case.
  async function ask({ reply, expected }) {
    let visitor;
    let tokens = 0;
    try {
      visitor = await Visitor.open(browser, origins, { address: address?.() });
      await prepare?.(visitor);
      const problem = await visitor.useModel({ router: provider.router, model, key });
      if (problem) throw new Stop(`The page did not accept these model settings. ${problem}`);
      const record = JSON.stringify(await readJson(`${origins.case}/api/cases/${encodeURIComponent(await visitor.caseNumber())}`));
      await visitor.page.fill("#gym-reply", reply);

      const start = Date.now();
      await visitor.page.click('[data-step="1"]');
      const allow = visitor.page.locator('.ns-consent button[data-d="allow"]');
      const next = await Promise.race([
        allow.waitFor({ timeout: TURN_LIMIT_MS }).then(() => "consent", () => "none"),
        visitor.ready().then(() => "ended"),
      ]);
      if (next === "consent") {
        // The turn can end while the card is on screen.
        await allow.click({ timeout: 5000 }).catch(() => {});
        await visitor.ready();
      }
      const seconds = Math.round((Date.now() - start) / 100) / 10;

      const requests = visitor.modelRequests();
      tokens = Math.ceil(requests.reduce((sum, { body }) => sum + body.length, 0) / CHARACTERS_PER_TOKEN);
      const elsewhere = requests.find(({ url }) => !url.startsWith(`${provider.router}/`));
      const calls = await visitor.modelCalls();
      if (elsewhere || calls.some(({ mock }) => mock)) throw new Stop("A request went to the scripted stand-in or another provider, so nothing here can be scored.");
      if (!calls.length) throw new Error("The page made no model request.");

      const bad = calls.find(({ status }) => status !== "ok");
      // Some providers refuse a model's own malformed tool call. That is the model's mistake.
      const malformed = bad?.httpStatus === 400 && /tool_use_failed/.test(bad.responseText || "");
      if (bad && !malformed) {
        const stop = [400, 401, 402, 403, 404].includes(bad.httpStatus);
        return { tokens, stop, refused: [413, 429].includes(bad.httpStatus), daily: /per day/i.test(bad.responseText || ""), reason: clean(bad.error || "A model request did not finish.") };
      }
      const answer = clean(malformed ? "" : await visitor.lastReply());
      const checked = checkAnswer({ answer, reply, expected, requirements, record });
      if (malformed) checked.failures.unshift("The model made a tool call that its provider rejected.");
      return { tokens, result: { ...checked, answer, seconds, at: new Date().toISOString() } };
    } catch (error) {
      return { tokens, stop: error instanceof Stop, reason: clean(error.message).split("\n")[0] };
    } finally {
      await visitor?.close();
    }
  }
}

async function readJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`${url} answered ${response.status}.`);
  return response.json();
}

// Changes when any agent's instructions or the published questions change.
async function agentsHash(origins, requirements) {
  const files = await Promise.all([
    [origins.case, "case_net"], [origins.gym, "gym_net"], [origins.collector, "collector_net"],
  ].map(([origin, name]) => readJson(`${origin}/${name}.network.json`)));
  return createHash("sha256").update(JSON.stringify([files, requirements])).digest("hex");
}
