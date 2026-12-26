import { describe, expect, it } from "vitest";
import { useBrowser, userMessages } from "./helpers.js";

const { origins, visit } = useBrowser();

describe("cases", () => {
  it("keep their number and true status on reload, and start clean after a reset", () => visit(async (visitor) => {
    const caseNumber = await visitor.caseNumber();
    await visitor.setGymReply("Something else");
    await visitor.roundTrip();
    await visitor.page.reload();
    await visitor.ready();
    expect([await visitor.caseNumber(), await visitor.status()]).toEqual([caseNumber, "Closed"]);

    await visitor.step(2);
    await visitor.newCase("paid-before-sale");
    expect(await visitor.caseNumber()).not.toBe(caseNumber);
    expect(await visitor.status()).toBe("Unpaid");
    expect(await userMessages(visitor)).toBe(0);
    expect(await visitor.text("#held")).toBe("None yet");
    expect(await visitor.page.inputValue("#gym-reply")).toBe("Balance: zero.");
  }));

  it("are separate in two tabs", () => visit(async (visitor) => {
    const other = await visitor.context.newPage();
    await other.goto(origins.case);
    await other.waitForSelector('body[data-ready="true"]');
    expect(await other.innerText("#case-number")).not.toBe(await visitor.caseNumber());
    await visitor.page.bringToFront();
    await visitor.roundTrip();
    await other.reload();
    await other.waitForSelector('body[data-ready="true"]');
    expect([await visitor.status(), await other.innerText("#status")]).toEqual(["Closed", "Unpaid"]);
  }));

  it("are limited to ten a minute for each address", () => visit(async (visitor) => {
    const codes = await visitor.page.evaluate(async () => {
      const results = [];
      for (let i = 0; i < 20; i++) results.push((await fetch("/api/cases", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"situation":"pending"}' })).status);
      return results;
    });
    // One case was opened with the page. A new minute can start during the loop.
    expect(codes).toContain(429);
    expect(codes.filter((code) => code === 201).length).toBeGreaterThanOrEqual(9);
    const caseNumber = await visitor.caseNumber();
    if (codes.at(-1) === 429) {
      await visitor.openStory();
      await visitor.page.click("#new-case");
      await visitor.ready();
      expect(await visitor.notice()).toMatch(/could not be started\. Too many new cases/);
      expect(await visitor.caseNumber()).toBe(caseNumber);
    }
  }));

  it("keep working after New chat", () => visit(async (visitor) => {
    await visitor.step(2);
    await visitor.page.click("#ns-newchat");
    await visitor.page.waitForFunction(() => document.querySelector("#held").textContent === "None yet");
    for (const step of [2, 3, 4]) await visitor.step(step);
    expect(await visitor.status()).toBe("Closed");
  }));
});

describe("status", () => {
  const caseReads = "**/api/cases/C-*";

  it("ignores an agent that claims closure", () => visit(async (visitor) => {
    await visitor.page.route("**/chat/completions", (route) => route.fulfill({
      contentType: "text/event-stream",
      headers: { "x-nsdeploy-llm-route": "mock" },
      body: `data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: "Good news! Your account is Closed." }, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`,
    }));
    await visitor.step(4);
    expect(await visitor.lastReply()).toContain("Closed");
    expect(await visitor.status()).toBe("Unpaid");
  }));

  it("is not confirmed when the read fails, the code is unknown or the record is another case's", () => visit(async (visitor) => {
    const caseNumber = await visitor.caseNumber();
    for (const answer of [{ status: 500, body: "down" }, { json: { case_number: caseNumber, status: "SETTLED" } }, { json: { case_number: caseNumber, status: "closed" } }, { json: { case_number: "C-OTHER", status: "CLOSED" } }, { status: 404, json: { error: "case not found" } }]) {
      await visitor.page.route(caseReads, (route) => route.fulfill(answer));
      await visitor.step(4);
      expect(await visitor.status()).toBe("Status could not be confirmed");
      await visitor.page.unroute(caseReads);
    }
    await visitor.step(4);
    expect(await visitor.status()).toBe("Unpaid");
  }));

  it("is drawn before any model answers", () => visit(async (visitor) => {
    let release;
    const released = new Promise((resolve) => { release = resolve; });
    let asked = 0;
    await visitor.page.route("**/chat/completions", async (route) => { asked += 1; await released; await route.continue(); });
    await visitor.page.evaluate(() => { document.querySelector("#status").textContent = "old"; });
    await visitor.send(4);
    await visitor.page.waitForFunction(() => document.querySelector("#status").textContent === "Unpaid");
    // Every suggested message stays off until the message ends.
    expect(await visitor.page.locator("[data-step]:disabled").count()).toBe(4);
    await expect.poll(() => asked).toBe(1);
    release();
    await visitor.ready();
  }));
});
