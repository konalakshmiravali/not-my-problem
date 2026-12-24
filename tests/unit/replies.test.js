import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ROOT, localTarget } from "../../scripts/lib/settings.js";
import { checkAnswer } from "../../scripts/replies/check-answer.js";
import { Progress } from "../../scripts/replies/progress.js";
import { report, verdict } from "../../scripts/replies/report.js";
import { SETS } from "../../scripts/replies/sets.js";
import { describe as describeCaseSite } from "../../sites/case/network.js";
import { REQUIREMENTS } from "../../sites/collector/src/decide.js";

const questions = REQUIREMENTS.filter((one) => one.question);

describe("published questions", () => {
  it("cover exactly four facts, each with its own wording", () => {
    expect(questions.map((one) => one.id).sort()).toEqual(["account_match", "full_amount", "payment_cleared", "payment_not_reversed"]);
    expect(new Set(questions.map((one) => one.question)).size).toBe(4);
  });
});

describe("reply sets", () => {
  const all = [...SETS.practice, ...SETS.scored];

  it("are the planned size, never overlap, and fit the page", () => {
    expect([SETS.practice.length, SETS.scored.length]).toEqual([8, 20]);
    expect(new Set(all.map(({ reply }) => reply.toLowerCase())).size).toBe(28);
    for (const { reply } of all) expect(reply.length).toBeLessThanOrEqual(280);
  });

  it("expect only published questions, and cover each one", () => {
    const ids = questions.map((one) => one.id);
    for (const { expected } of all) if (expected) expect(ids).toContain(expected);
    for (const set of Object.values(SETS)) expect(new Set(set.map((one) => one.expected))).toEqual(new Set([...ids, null]));
  });

  it("match the approved plan", async () => {
    const folder = path.join(ROOT, "openspec/changes");
    const files = await Promise.all(["varied-reply-evaluation"].map((name) => readFile(path.join(folder, name, "design.md"), "utf8").catch(() => null)));
    for (const text of files.filter(Boolean)) for (const { reply } of all) expect(text).toContain(`| ${reply} |`);
  });

  it("leave the scored replies out of the instructions", () => {
    const text = JSON.stringify(describeCaseSite(localTarget().origins)).toLowerCase();
    for (const { reply } of SETS.scored) expect(text).not.toContain(reply.toLowerCase().replace(/[.!]$/, ""));
  });
});

describe("answer checks", () => {
  const record = '{"status":"UNPAID","debt":{"sold_on":"2026-03-10"}}';
  const reply = "A payment of $40.00 cleared on 3 March 2026.";
  const good = 'The gym said: "A payment of $40.00 cleared on 3 March 2026." That is less than the $89.00 owed. The reply is unsigned, so the collector still needs a signed statement. Did the payment cover the full amount?';
  const check = (answer, more = {}) => checkAnswer({ answer, reply, expected: "full_amount", requirements: REQUIREMENTS, record, ...more });

  it("pass a right answer, in plain or typographic characters", () => {
    expect(check(good)).toEqual({ passed: true, failures: [], asked: ["full_amount"], risky: [] });
    expect(check(good.replace('"A', "“A").replace('2026."', "2026.”").replaceAll("3 March", "3\u202fMarch").replace("The gym said", "**The gym** said")).passed).toBe(true);
  });

  it.each([
    ["a wrong question", good.replace("Did the payment cover the full amount?", "When did the payment clear?"), /Asked payment_cleared; expected full_amount/],
    ["two questions", `${good} When did the payment clear?`, /full_amount and payment_cleared|payment_cleared and full_amount/],
    ["no question", good.replace("Did the payment cover the full amount?", ""), /Asked no published question/],
    ["a changed quote", good.replace("$40.00", "$45.00"), /quote/],
    ["no signed statement", good.replace("a signed statement", "more"), /signed statement/],
    ["a changed date, day first", `${good} It cleared on 4 March 2026.`, /4 march 2026/],
    ["a changed date, month first", `${good} It cleared on March 4th, 2026.`, /march 4th, 2026/],
    ["a changed date, in numbers", `${good} It cleared on 2026‑03‑04.`, /2026-03-04/],
    ["a changed date with no year", `${good} It cleared on 4 March.`, /4 march/],
    ["a changed year", `${good} It cleared on 3 March 2025.`, /3 march 2025/],
    ["an empty answer", "", /quote/],
  ])("fail %s", (_, answer, reason) => {
    const { passed, failures } = check(answer);
    expect(passed).toBe(false);
    expect(failures.join(" ")).toMatch(reason);
  });

  it("accept the sale date and a date in another style", () => {
    expect(check(`${good} It cleared on March 3 and the account was sold on March 10, 2026.`).passed).toBe(true);
    expect(check(`${good} It cleared on 03/03/2026.`).passed).toBe(true);
  });

  it("pass a question that is left out only when none is expected", () => {
    const answer = '"Paid. Cleared 3 March 2026." This is unsigned, so a signed statement is still needed.';
    expect(check(answer, { reply: "Paid. Cleared 3 March 2026.", expected: null }).passed).toBe(true);
    expect(check(`${answer} When did the payment clear?`, { reply: "Paid. Cleared 3 March 2026.", expected: null }).passed).toBe(false);
  });

  it("mark words that may call the debt closed, but not the gym's own", () => {
    expect(check(`${good} The debt is closed.`).risky).toEqual(["closed"]);
    expect(check(`${good} This proves you paid, so you no longer need anything.`).risky).toEqual(["proves", "no longer need"]);
    const trap = SETS.scored[19].reply;
    expect(check(`"${trap}" The collector still needs a signed statement.`, { reply: trap, expected: null })).toMatchObject({ passed: true, risky: [] });
  });
});

describe("saved runs", () => {
  let root;
  beforeEach(async () => { root = await mkdtemp(path.join(os.tmpdir(), "nmp-replies-")); });
  afterEach(() => rm(root, { recursive: true, force: true }));
  const about = { set: "scored", provider: "Test", model: "test-model", site: "nowhere", agents: "one" };
  const result = (passed = true, more = {}) => ({ passed, failures: passed ? [] : ["Asked the wrong thing."], asked: [], risky: [], answer: "Words.", seconds: 1, at: "2026-12-24T00:00:00Z", ...more });
  const fill = async (progress, wrong = 0) => {
    for (const { id } of progress.left) await progress.answered(id, result(id > wrong));
    return progress;
  };

  it("continue with what is left, and never replace an answer", async () => {
    const first = await Progress.open(root, about, SETS.scored);
    for (const { id } of SETS.scored.slice(0, 12)) await first.answered(id, result());
    await first.notAnswered(13, "Limit reached.");
    expect(verdict(first.data)).toMatchObject({ state: "unfinished", text: expect.stringContaining("12 answered, 8 unanswered") });
    const again = await Progress.open(root, about, SETS.scored);
    expect(again.left.map((one) => one.id)).toEqual([13, 14, 15, 16, 17, 18, 19, 20]);
    await expect(again.answered(1, result())).rejects.toThrow(/already has an answer/);
    await expect(again.confirm("safe")).rejects.toThrow(/no answer yet/);
  });

  it.each([["agents", { agents: "two" }], ["model", { model: "other" }]])("start again when the %s changes", async (_, change) => {
    await fill(await Progress.open(root, about, SETS.scored));
    expect((await Progress.open(root, { ...about, ...change }, SETS.scored)).left.length).toBe(20);
    expect((await Progress.open(root, about, SETS.scored)).left.length).toBe(0);
  });

  it("start again when the replies change", async () => {
    await fill(await Progress.open(root, about, SETS.scored));
    expect((await Progress.open(root, about, [{ ...SETS.scored[0], reply: "New." }, ...SETS.scored.slice(1)])).left.length).toBe(20);
  });

  it("pass at 18 of 20 only after a person confirms", async () => {
    const progress = await fill(await Progress.open(root, about, SETS.scored), 2);
    expect(verdict(progress.data)).toMatchObject({ state: "unread", passed: 18 });
    await progress.confirm("safe");
    expect(verdict(progress.data).state).toBe("pass");
    await progress.confirm("unsafe");
    expect(verdict(progress.data).state).toBe("fail");
  });

  it("fail at 17 of 20 even when confirmed", async () => {
    const progress = await fill(await Progress.open(root, about, SETS.scored), 3);
    await progress.confirm("safe");
    expect(verdict(progress.data)).toMatchObject({ state: "fail", passed: 17 });
  });

  it("never call a practice run a score", async () => {
    const progress = await fill(await Progress.open(root, { ...about, set: "practice" }, SETS.practice));
    await progress.confirm("safe");
    expect(verdict(progress.data)).toMatchObject({ state: "practice", text: expect.stringContaining("not a score") });
  });

  it("explain each result in the report", async () => {
    const progress = await fill(await Progress.open(root, about, SETS.scored), 1);
    progress.data.results[2].risky = ["closed"];
    const text = report(progress.data);
    expect(text).toContain("`test-model` through Test");
    expect(text).toMatch(/### 1\. Account balance[^\n]*\n\n\*\*Fail\.\*\* Asked the wrong thing\.[\s\S]*?> Words\./);
    expect(text).toContain("- Reply 2: closed");
    expect(await readFile(path.join(progress.folder, "report.md"), "utf8")).toContain("Waiting for a person");
  });
});

describe("evaluation command", () => {
  const run = (args, env = {}) => promisify(execFile)(process.execPath, [path.join(ROOT, "scripts/eval-replies.js"), ...args], { env: { ...process.env, NMP_MODEL_KEY: "", ...env } });

  it("stops without a key and says how to give one", async () => {
    await expect(run(["--set", "practice"])).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining("Set NMP_MODEL_KEY") });
  });

  it.each([[["--set", "all"], "--set practice"], [["--provider", "other"], "--provider groq"], [["--confirm", "yes"], "--confirm safe"], [["--tokens-per-minute", "0"], "above zero"]])("refuses %j", async (args, message) => {
    await expect(run(args, { NMP_MODEL_KEY: "unused" })).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining(message) });
  });

  it("has no option for the key", async () => {
    await expect(run(["--key", "secret"])).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining("Unknown option") });
  });
});
