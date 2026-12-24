import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { launchBrowser } from "../../scripts/lib/visitor.js";
import { verdict } from "../../scripts/replies/report.js";
import { runReplies } from "../../scripts/replies/run.js";
import { SETS } from "../../scripts/replies/sets.js";
import { answer as scripted } from "../../sites/case/src/scripted-model.js";
import { REQUIREMENTS } from "../../sites/collector/src/decide.js";

const KEY = "gsk_made_up_key_for_tests_only";
const provider = { name: "Fake provider", router: "https://api.groq.com/openai/v1" };
const questionFor = (reply) => REQUIREMENTS.find((one) => one.id === SETS.practice.find((item) => item.reply === reply)?.expected)?.question || "";
const rightAnswer = (reply) => `The gym said: "${reply}" The reply is unsigned, so the collector still needs a signed statement. ${questionFor(reply)}`;

let browser;
let root;
let lines;
let waits;
beforeAll(async () => { 
  // A proxy that does not exist, so nothing but the local sites can be reached.
  browser = await launchBrowser({ proxy: { server: "http://127.0.0.1:9", bypass: "127.0.0.1,localhost" } });
});
afterAll(() => browser?.close());
beforeEach(async () => { root = await mkdtemp(path.join(os.tmpdir(), "nmp-replies-")); lines = []; waits = []; });
afterEach(() => rm(root, { recursive: true, force: true }));

// Answers the page in the provider's place, inside the browser. Nothing leaves it.
function fake({ final = rightAnswer, refuse = () => null, seen = [] } = {}) {
  return (visitor) => visitor.page.route(`${provider.router}/**`, async (route) => {
    if (route.request().url().endsWith("/models")) return route.fulfill({ json: { data: [{ id: "openai/gpt-oss-120b" }] } });
    const body = route.request().postDataJSON();
    const reply = await visitor.page.inputValue("#gym-reply");
    seen.push({ reply, key: route.request().headers().authorization });
    const refusal = refuse(reply, seen);
    if (refusal) return route.fulfill(refusal);
    const { content = null, toolCall } = scripted(body);
    const front = body.tools?.some((one) => one.function.name === "gym_desk");
    const delta = toolCall
      ? { role: "assistant", tool_calls: [{ index: 0, id: `call_${seen.length}`, type: "function", function: { name: toolCall.name, arguments: JSON.stringify(toolCall.args) } }] }
      : { role: "assistant", content: front ? final(reply) : content };
    return route.fulfill({
      contentType: "text/event-stream",
      body: `data: ${JSON.stringify({ model: body.model, choices: [{ index: 0, delta, finish_reason: toolCall ? "tool_calls" : "stop" }] })}\n\ndata: [DONE]\n\n`,
    });
  });
}

const run = (prepare, more = {}) => runReplies({
  browser, origins: inject("origins"), set: "practice", provider, model: "openai/gpt-oss-120b", key: KEY, root, code: "test", site: "test", prepare,
  log: (line) => lines.push(line), sleep: async (ms) => { waits.push(ms); },
  address: () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 255)).join(".")}`, ...more,
});
const saved = async () => {
  const files = (await readdir(root, { recursive: true, withFileTypes: true })).filter((one) => one.isFile());
  return (await Promise.all(files.map((one) => readFile(path.join(one.parentPath, one.name), "utf8")))).join("\n");
};
const refusal = (status, message = "Rate limit reached") => ({ status, json: { error: { message, code: message } } });

describe("the reply evaluation, with a fake provider", () => {
  it("scores right and wrong answers, paces itself and never writes the key", async () => {
    const seen = [];
    const wrong = SETS.practice[1].reply;
    const { data } = await run(fake({ seen, final: (reply) => (reply === wrong ? `${rightAnswer(reply)} When did the payment clear? ${KEY}` : rightAnswer(reply)) }));
    expect(verdict(data)).toMatchObject({ state: "practice", passed: 7 });
    expect(data.results[2]).toMatchObject({ passed: false, asked: ["payment_cleared"] });
    expect(new Set(seen.map((one) => one.reply)).size).toBe(8);
    expect(seen.every((one) => one.key === `Bearer ${KEY}`)).toBe(true);
    // About a minute's allowance each, and no wait after the last one.
    expect(waits.length).toBe(7);
    for (const ms of waits) expect(ms).toBeGreaterThan(40_000);
    expect(await saved()).toContain("[key removed]");
    expect((await saved()) + lines.join("\n")).not.toContain(KEY);

    const before = seen.length;
    await run(fake({ seen }));
    expect(seen.length).toBe(before);
  });

  it("stops at a limit, then asks only what is left", async () => {
    const late = new Set(SETS.practice.slice(3).map((one) => one.reply));
    const first = await run(fake({ refuse: (reply) => (late.has(reply) ? refusal(429) : null) }));
    expect(verdict(first.data)).toMatchObject({ state: "unfinished", passed: 3 });
    expect(first.data.unanswered[4]).toMatch(/429/);
    expect(waits).toContain(65_000);
    const seen = [];
    const second = await run(fake({ seen }));
    expect(new Set(seen.map((one) => one.reply))).toEqual(late);
    expect(verdict(second.data)).toMatchObject({ state: "practice", passed: 8 });
  });

  it("does not try again on a daily limit, and leaves the account name out", async () => {
    const { data } = await run(fake({ refuse: () => refusal(429, "Limit reached for org_madeup123 on requests per day") }));
    expect(data.unanswered[1]).toMatch(/requests per day/);
    expect(waits).toEqual([]);
    expect((await saved()) + lines.join("\n")).not.toContain("org_madeup123");
  });

  it("stops at once when the key is refused, and tells a model's bad tool call apart", async () => {
    const seen = [];
    const { data } = await run(fake({ seen, refuse: () => refusal(401, `Invalid key ${KEY}`) }));
    expect(Object.keys(data.results)).toEqual([]);
    expect(new Set(seen.map((one) => one.reply)).size).toBe(1);
    expect((await saved()) + lines.join("\n")).not.toContain(KEY);

    const bad = await run(fake({ refuse: () => refusal(400, "tool_use_failed") }), { model: "openai/gpt-oss-120b", root: path.join(root, "two") });
    expect(bad.data.results[1].failures[0]).toMatch(/tool call that its provider rejected/);
  });

  it("never scores the scripted stand-in, an unknown model, or a run that was not agreed to", async () => {
    const mock = { name: "Stand-in", router: `${inject("origins").case}/api/llm/v1` };
    expect((await run(undefined, { provider: mock, model: "alibaba/qwen3.8-flash" })).data.results).toEqual({});
    expect((await run(fake(), { model: "no/such-model" })).data.results).toEqual({});
    expect(lines.join("\n")).toMatch(/did not accept these model settings/);
    const seen = [];
    await run(fake({ seen }), { agree: async () => false });
    expect(seen).toEqual([]);
    await expect(run(fake(), { key: "" })).rejects.toThrow(/No model key/);
  });
});
