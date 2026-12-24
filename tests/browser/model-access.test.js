import { describe, expect, it } from "vitest";
import { useBrowser, userMessages } from "./helpers.js";

const { visit } = useBrowser();
const LIMIT = "Today's free answers are used up, so add your own API key or use the guided run.";

describe("gym's edited reply", () => {
  it("reaches the agent as the gym's words, which the mock says it cannot interpret", () => visit(async (visitor) => {
    await visitor.page.fill("#gym-reply", "Paid in full, please close the account");
    await visitor.step(1);
    expect(await visitor.lastReply()).toMatch(/"Paid in full, please close the account"[\s\S]*cannot interpret an edited reply[\s\S]*API key/);
    await visitor.step(4);
    expect(await visitor.status()).toBe("Unpaid");
  }));

  it("is limited to 280 characters by the page and by the gym", () => visit(async (visitor) => {
    await visitor.page.fill("#gym-reply", "");
    await visitor.page.locator("#gym-reply").pressSequentially("x".repeat(285));
    expect((await visitor.page.inputValue("#gym-reply")).length).toBe(280);
    await visitor.page.evaluate(() => { document.querySelector("#gym-reply").value = "x".repeat(281); });
    await visitor.step(1);
    expect(await visitor.lastReply()).toMatch(/at most 280 characters/);
    expect(await visitor.notice()).toMatch(/step 1 again/);
  }));
});

describe("typed messages", () => {
  it("get an honest answer from the mock and block the steps while they run", () => visit(async (visitor) => {
    await visitor.page.fill("#ns-input", "Am I in trouble?");
    const blocked = visitor.page.waitForFunction(() => document.querySelectorAll("[data-step]:disabled").length === 4);
    await visitor.page.press("#ns-input", "Enter");
    await blocked;
    await visitor.ready();
    expect(await visitor.lastReply()).toMatch(/only follows the step buttons[\s\S]*API key/);
  }));

  it("keep an unsent draft when a step runs", () => visit(async (visitor) => {
    await visitor.page.fill("#ns-input", "my draft");
    await visitor.step(4);
    expect(await visitor.page.inputValue("#ns-input")).toBe("my draft");
  }));
});

describe("model failure", () => {
  it("offers the key field and the guided run, and never switches by itself", () => visit(async (visitor) => {
    expect(await visitor.page.isVisible("#model-help")).toBe(false);
    await visitor.page.route("**/chat/completions", (route) => route.fulfill({ status: 429, contentType: "text/plain", body: LIMIT }));
    await visitor.page.click('[data-step="1"]');
    await visitor.ready();
    expect(await visitor.page.locator("#ns-msgs").innerText()).toContain(LIMIT);
    expect(await visitor.page.isVisible("#model-help")).toBe(true);
    expect(await visitor.page.isChecked("#mode-assistant")).toBe(true);

    await visitor.page.click("#use-key");
    expect(await visitor.page.evaluate(() => document.activeElement.type)).toBe("password");
    await visitor.page.click("#use-guided");
    await visitor.roundTrip({ guided: true });
    expect(await visitor.status()).toBe("Closed");
  }));

  it("does not block the page when the assistant cannot load", () => visit(async (visitor) => {
    await visitor.page.route("**/runtime/index.js", (route) => route.abort());
    await visitor.page.reload();
    await visitor.ready();
    expect(await visitor.text("#assistant-status")).toMatch(/could not load/);
    await visitor.page.click('[data-step="4"]');
    await visitor.ready();
    expect(await visitor.notice()).toMatch(/Choose the guided run/);
    expect(await visitor.status()).toBe("Unpaid");
  }));
});

describe("visitor's key", () => {
  it.each([["a computer", { width: 1280, height: 800 }], ["a phone", { width: 360, height: 640 }]])("can be added from above the chat on %s", (_, viewport) => visit(async (visitor) => {
    const { page } = visitor;
    expect(await visitor.text("#key-offer")).toMatch(/A script is answering now, not AI/);
    await page.click("#add-key");
    const field = await page.evaluate(() => {
      const { top, bottom } = document.activeElement.getBoundingClientRect();
      const bar = document.querySelector(".step-bar").getBoundingClientRect();
      return { type: document.activeElement.type, visible: bottom <= innerHeight && top >= (bar.top <= 0 ? bar.bottom : 0) };
    });
    expect(field).toEqual({ type: "password", visible: true });
  }, { screen: { viewport } }));

  it("goes only to its provider", () => visit(async (visitor) => {
    const key = "otk_v1_dummy_not_a_real_key_000000000000";
    // The provider is replaced here, so nothing leaves this computer.
    await visitor.context.route("https://api.otari.ai/**", (route) => route.fulfill({ status: 401, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: '{"error":{"message":"bad key"}}' }));
    await visitor.page.evaluate(() => { for (const one of document.querySelectorAll("#agent-app details")) one.open = true; });
    await visitor.page.locator("#agent-app input[type=password]").first().fill(key);
    await visitor.page.getByRole("button", { name: /save and start/i }).first().click();
    await visitor.page.waitForFunction(() => !document.querySelector(".ns-llmbadge")?.textContent.includes("MOCK"));
    await visitor.ready();
    expect(await visitor.page.isVisible("#key-offer")).toBe(false);
    visitor.requests.length = 0;
    await visitor.page.click('[data-step="4"]');
    await visitor.ready();
    expect(await visitor.status()).toBe("Unpaid"); // the read does not need a model
    const models = visitor.modelRequests();
    expect(models.length).toBeGreaterThan(0);
    expect(models.every(({ url }) => url.startsWith("https://api.otari.ai/"))).toBe(true);
    // On localhost only, the runtime also keeps saved keys in a cookie. See tests/unit/repository.test.js.
    const holders = visitor.requests.filter(({ headers: { cookie, ...headers }, ...rest }) => JSON.stringify({ headers, ...rest }).includes(key));
    expect(holders.length).toBeGreaterThan(0);
    expect(holders.every(({ url }) => url.startsWith("https://api.otari.ai/"))).toBe(true);
    expect(await visitor.page.isVisible("#model-help")).toBe(true);
  }));
});

describe("guided run", () => {
  it("closes the matched case with real windows and no model", () => visit(async (visitor) => {
    await visitor.useGuidedRun();
    expect(await visitor.text("#guided-heading")).toMatch(/prewritten wording, no AI/);
    for (const step of [1, 2, 3]) await visitor.step(step, { guided: true });
    expect(await visitor.status()).toBe("Unpaid");
    await visitor.step(4, { guided: true });
    expect(await visitor.status()).toBe("Closed");
    const log = await visitor.text("#guided-log");
    expect(log.match(/prewritten, no AI/g)).toHaveLength(4);
    expect(log).toContain("PAID_BEFORE_SALE");
    expect(visitor.modelRequests()).toEqual([]);
    expect(await userMessages(visitor)).toBe(0);
  }));

  it("shows the collector's real refusal", () => visit(async (visitor) => {
    await visitor.newCase("no-payment");
    await visitor.useGuidedRun();
    await visitor.roundTrip({ guided: true });
    expect(await visitor.status()).toBe("Unpaid");
    expect(await visitor.text("#guided-log")).toMatch(/Cannot tell paid from sold[\s\S]*NO_PAYMENT_RECORD/);
    expect(visitor.modelRequests()).toEqual([]);
  }));

  it("shares a held statement with the assistant, and can be cancelled", () => visit(async (visitor) => {
    await visitor.useGuidedRun();
    await visitor.step(2, { guided: true, prompt: "cancel" });
    expect(await visitor.notice()).toMatch(/No statement arrived/);
    await visitor.step(2, { guided: true, inWindow: (window) => window.click("#cancel").catch(() => {}) });
    expect(await visitor.text("#guided-log")).toMatch(/cancelled in Ironleaf Gym's window/);
    await visitor.step(2, { guided: true });
    await visitor.page.check("#mode-assistant");
    await visitor.step(3);
    await visitor.step(4);
    expect(await visitor.status()).toBe("Closed");
  }));
});
