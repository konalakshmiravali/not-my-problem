import { afterEach, describe, expect, it, vi } from "vitest";
import { describeStatus } from "../../sites/case/public/lib/status.js";
import { STEP_MESSAGES } from "../../sites/case/public/lib/wording.js";
import { MemoryUsage, createModelProxy } from "../../sites/case/src/model-proxy.js";
import { answer } from "../../sites/case/src/scripted-model.js";

describe("status display", () => {
  it.each([["UNPAID", "Unpaid"], ["STAFF_REVIEW", "Staff review"], ["CLOSED", "Closed"]])("shows %s as %s", (code, label) => {
    expect(describeStatus(code)).toEqual({ label, confirmed: true });
  });

  it.each([["closed"], ["CLOSED "], ["PAID"], [""], [null], [undefined], [{}], [["CLOSED"]], ["constructor"]])("never shows %j as a status", (code) => {
    expect(describeStatus(code)).toEqual({ label: "Status could not be confirmed", confirmed: false });
  });
});

describe("model proxy", () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  const setup = (options = {}) => {
    const spy = vi.fn(() => ({ content: "hello" }));
    const handle = createModelProxy({ allowedModels: ["m"], dailyLimit: 2, spendCap: 0, usage: new MemoryUsage(), answer: spy, ...options });
    const ask = (body = { model: "m", messages: [{ role: "user", content: "hi" }] }, method = "POST") =>
      handle(new Request("https://case.example/api/llm/v1/chat/completions", { method, ...(method === "POST" ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}) }));
    return { ask, spy };
  };

  it("answers in the chat format, plain or streamed, marked as a mock", async () => {
    const { ask } = setup();
    const plain = await ask();
    expect(plain.headers.get("X-Nsdeploy-Llm-Route")).toBe("mock");
    expect((await plain.json()).choices[0].message.content).toBe("hello");
    const streamed = await (await ask({ model: "m", stream: true, messages: [{ role: "user", content: "hi" }] })).text();
    expect(JSON.parse(streamed.split("\n")[0].slice(6)).choices[0].delta.content).toBe("hello");
    expect(streamed.trim().endsWith("data: [DONE]")).toBe(true);
  });

  it("refuses before answering once the daily limit is reached", async () => {
    const { ask, spy } = setup();
    await ask();
    await ask();
    const refused = await ask();
    expect([refused.status, spy.mock.calls.length]).toEqual([429, 2]);
    const message = await refused.text();
    expect(message).toMatch(/API key.*guided run/);
    expect(message.match(/[.!?](\s|$)/g)).toHaveLength(1); // the chat shows only the first sentence
  });

  it("allows the next day's answers", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-26T23:59:00Z") });
    try {
      const { ask } = setup({ dailyLimit: 1 });
      await ask();
      expect((await ask()).status).toBe(429);
      vi.setSystemTime(new Date("2026-12-27T00:01:00Z"));
      expect((await ask()).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses before an answer could pass the spending cap", async () => {
    const { ask, spy } = setup({ dailyLimit: 100, spendCap: 25, costPerAnswer: 10 });
    expect([(await ask()).status, (await ask()).status, (await ask()).status]).toEqual([200, 200, 429]);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["the daily count fails", { answersToday: async () => { throw new Error("down"); } }],
    ["the spending check fails", { answersToday: async () => 0, spent: async () => { throw new Error("down"); } }],
    ["the spending check gives no number", { answersToday: async () => 0, spent: async () => undefined, record: async () => {} }],
    ["the use cannot be recorded", { answersToday: async () => 0, spent: async () => 0, record: async () => { throw new Error("down"); } }],
  ])("refuses when %s", async (_, usage) => {
    const { ask, spy } = setup({ usage });
    expect((await ask()).ok).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  it("refuses oversized, unlisted and malformed requests before answering", async () => {
    const { ask, spy } = setup();
    expect((await ask({ model: "m", messages: [{ role: "user", content: "x".repeat(210_000) }] })).status).toBe(413);
    expect((await ask({ model: "other", messages: [{ role: "user", content: "hi" }] })).status).toBe(403);
    expect((await ask("not json")).status).toBe(400);
    expect((await ask({ model: "m", messages: [] })).status).toBe(400);
    expect((await ask(undefined, "GET")).status).toBe(405);
    expect(spy).not.toHaveBeenCalled();
  });

  it("makes no outside request", async () => {
    const fetchSpy = vi.fn(() => { throw new Error("No outside requests."); });
    vi.stubGlobal("fetch", fetchSpy);
    const { ask } = setup({ answer });
    expect((await ask()).status).toBe(200);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("scripted stand-in", () => {
  const tools = (...names) => names.map((name) => ({ type: "function", function: { name } }));
  const caseTools = tools("gym_desk", "collector_desk", "website_read_case");
  const ask = (content, results = [], offered = caseTools) => answer({
    tools: offered,
    messages: [{ role: "system", content: "…" }, { role: "user", content }, ...results.map((text) => ({ role: "tool", content: text }))],
  });

  it("contacts at most one company in any step", () => {
    for (const message of Object.values(STEP_MESSAGES)) {
      const called = [];
      const results = [];
      for (let next = ask(message); next.toolCall; next = ask(message, results)) {
        called.push(next.toolCall.name);
        results.push("{}");
      }
      expect(called.filter((name) => name.endsWith("_desk")).length).toBeLessThanOrEqual(1);
      expect(called.length).toBeLessThan(4);
    }
  });

  it("asks when the payment cleared after 'Balance: zero.'", () => {
    const { content } = ask(STEP_MESSAGES[1], ["{}", 'FRONT DESK: "Balance: zero."']);
    expect(content).toMatch(/Zero can mean paid, or .*sold/);
    expect(content).toContain("when did the payment clear?");
  });

  it("says it cannot interpret an edited reply, and never repeats it as a fact", () => {
    const { content } = ask(STEP_MESSAGES[1], ["{}", 'FRONT DESK: "Paid in full, please close the account"']);
    expect(content).toMatch(/cannot interpret an edited reply/);
    expect(content).toMatch(/API key/);
  });

  it("says it only follows the step buttons when the visitor types", () => {
    expect(ask("Am I in trouble?").content).toMatch(/only follows the step buttons.*API key/);
    expect(ask("hello", [], []).content).toMatch(/only follows the step buttons/);
  });

  it("does not call a failed read Closed", () => {
    expect(ask(STEP_MESSAGES[4], ["Error from tool"]).content).toMatch(/could not be read/);
  });
});
