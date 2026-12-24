import { describe, expect, it } from "vitest";
import { useBrowser } from "./helpers.js";

const { visit } = useBrowser();
const say = (content) => ({
  contentType: "text/event-stream",
  headers: { "x-nsdeploy-llm-route": "mock" },
  body: `data: ${JSON.stringify({ choices: [{ index: 0, delta: { content }, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`,
});

// Replaces the final words of the agents that have a given tool.
async function misquote(visitor, tool, isFinal, content) {
  let count = 0;
  await visitor.page.route("**/chat/completions", (route) => {
    const { messages, tools = [] } = route.request().postDataJSON();
    const results = messages.slice(messages.findLastIndex((one) => one.role === "user") + 1).filter((one) => one.role === "tool");
    if (!tools.some((one) => one.function.name === tool) || !isFinal(results)) return route.continue();
    count += 1;
    return route.fulfill(say(content));
  });
  return () => count;
}

// Found with a real model: the gym said 3 March, and an agent passed on 4 March.
describe("an agent that changes a date", () => {
  it("cannot change what the assistant reads or the page shows, when it is the gym's desk", () => visit(async (visitor) => {
    const changed = await misquote(visitor, "gym_net", (results) => results.length > 0, "Answered. The payment cleared on 2026-03-04.");
    await visitor.step(2);
    expect(changed()).toBe(1);
    expect(await visitor.notice()).toMatch(/Ironleaf Gym's exact words: .*cleared on 2026-03-03/);
    expect(await visitor.lastReply()).toContain("2026-03-03");
    expect(await visitor.lastReply()).not.toContain("2026-03-04");
  }));

  it("cannot change what the page shows, when it is the front assistant", () => visit(async (visitor) => {
    const changed = await misquote(visitor, "gym_desk", (results) => results.length > 1, "It cleared on 2026-03-04.");
    await visitor.step(2);
    expect(changed()).toBe(1);
    expect(await visitor.lastReply()).toContain("2026-03-04");
    expect(await visitor.notice()).toMatch(/cleared on 2026-03-03/);
  }));

  it("does not leave an old answer for the next message", () => visit(async (visitor) => {
    await visitor.step(2);
    await visitor.step(1, { consent: "decline" });
    expect(await visitor.notice()).toMatch(/gym did not answer/);
    expect(await visitor.page.evaluate('import("/lib/company-answers.js").then((answers) => answers.lastAnswer())')).toMatchObject({ ok: false });
  }));
});
