import { describe, expect, it } from "vitest";
import { useBrowser, userMessages } from "./helpers.js";

const { origins, visit } = useBrowser();
const nextStep = (visitor) => visitor.page.evaluate(() => [...document.querySelectorAll('[data-step][data-state="next"]')].map((button) => Number(button.dataset.step)));

describe("the case page", () => {
  it("suggests one message at a time, and moves on only after success", () => visit(async (visitor) => {
    const { page } = visitor;
    const suggested = () => page.locator("#suggested [data-step]").allInnerTexts();
    expect(await suggested()).toEqual(["Ask the gym about my account. What does it say?"]);
    expect(await page.isVisible("#again")).toBe(false);

    await visitor.step(1);
    expect(await userMessages(visitor)).toBe(1);
    expect(await suggested()).toEqual(["When did my payment clear? Please get a signed statement from the gym."]);

    await visitor.step(2, { prompt: "cancel" });
    expect(await nextStep(visitor)).toEqual([2]);
    await visitor.step(2);
    expect(await nextStep(visitor)).toEqual([3]);
    await visitor.step(3);
    expect(await nextStep(visitor)).toEqual([4]);
    expect(await visitor.status()).toBe("Unpaid");
    expect(await page.isVisible("#ending")).toBe(false);

    await visitor.step(4);
    expect(await visitor.status()).toBe("Closed");
    expect(await visitor.text("#ending")).toBe("Zero didn't mean paid. The signed date closed it.");
    expect(await page.isVisible("#suggested")).toBe(false);
    // Every message can still be sent again.
    await page.click("#again > summary");
    expect(await page.locator("#again [data-step]:enabled:visible").count()).toBe(4);
    await page.click("#again > summary");
    await visitor.step(1);
    expect(await userMessages(visitor)).toBe(6);
  }));

  it("shows each company's answer as a letter from its own website", () => visit(async (visitor) => {
    const { page } = visitor;
    const letters = page.locator("#ns-msgs .exchange");
    await visitor.step(1, { consent: "decline" });
    expect(await letters.count()).toBe(0);

    await visitor.step(1);
    expect(await letters.count()).toBe(1);
    expect(await visitor.letter()).toContain(`from its agent at ${new URL(origins.gym).host}`);
    expect(await visitor.letter()).toMatch(/Ironleaf Gym[\s\S]*asked: What does the front desk say[\s\S]*Balance: zero\.[\s\S]*Unsigned reply\. This is not proof/);
    // The letter comes after the question and before the assistant's reply.
    expect(await page.evaluate(() => [...document.querySelectorAll("#ns-msgs > *")].slice(-2).map((one) => one.classList[0]))).toEqual(["exchange", "ns-msg"]);

    await visitor.step(2);
    expect(await visitor.letter()).toMatch(/cleared on 2026-03-03[\s\S]*Signed by Ironleaf Gym's own server/);
    expect(await page.locator(".exchange .seal").count()).toBe(1);
    expect(await visitor.text("#held")).toBe("Held on this page");

    await visitor.step(3);
    expect(await visitor.letter()).toContain(`from its agent at ${new URL(origins.collector).host}`);
    expect(await visitor.letter()).toMatch(/PAID_BEFORE_SALE[\s\S]*own server checked the gym's signature/);
    expect(await visitor.text("#held")).toBe("Sent to collector");
  }));

  it("does not claim the signature was checked when the collector rejects it", () => visit(async (visitor) => {
    await visitor.step(2);
    await visitor.page.evaluate(() => {
      const { slyData } = window.__nsweb.engine;
      const [head, body, signature] = slyData.payment_statement.split(".");
      slyData.payment_statement = [head, body, signature.split("").reverse().join("")].join(".");
    });
    await visitor.step(3, { inWindow: (window) => window.click("#confirm").catch(() => {}) });
    const page = await visitor.page.locator("#ns-msgs").innerText();
    expect(page).not.toMatch(/checked the gym's signature/);
    await visitor.step(4);
    expect(await visitor.status()).toBe("Unpaid");
  }));

  it("lights the line to a company only while it is contacted", () => visit(async (visitor) => {
    const { page } = visitor;
    await page.evaluate(() => {
      window.contacts = [];
      new MutationObserver((changes) => {
        for (const { target } of changes) window.contacts.push(`${target.dataset.party} ${target.dataset.contact}`);
      }).observe(document.querySelector(".strip"), { subtree: true, attributeFilter: ["data-contact"] });
    });
    const contacts = () => page.evaluate(() => window.contacts.splice(0).filter((one, n, all) => one !== all[n - 1]));
    await visitor.step(1, { consent: "decline" });
    expect(await contacts()).toEqual([]);
    await visitor.step(1);
    expect(await contacts()).toEqual(["gym now", "gym answered"]);
    await visitor.step(2, { prompt: "cancel" });
    await contacts();
    await visitor.step(2);
    await contacts();
    await visitor.step(3, { prompt: "cancel" });
    expect(await contacts()).toEqual(["collector now", "collector none"]);
    await visitor.step(3);
    expect(await contacts()).toEqual(["collector now", "collector answered"]);
    await visitor.step(4);
    expect(await contacts()).toEqual([]);
    expect(await visitor.text("#contact")).toBe("On this page");
  }));

  it("sends a typed suggestion like the suggestion itself, and links to both companies", () => visit(async (visitor) => {
    const { page } = visitor;
    await page.fill("#ns-input", "Ask the gym about my account. What does it say?");
    await page.click("#ns-send");
    await page.locator('.ns-consent button[data-d="allow"]').click();
    await visitor.ready();
    expect(await nextStep(visitor)).toEqual([2]);
    expect(await page.inputValue("#ns-input")).toBe("");
    expect(await page.locator(".strip a").evaluateAll((links) => links.map((link) => new URL(link.href).origin))).toEqual([origins.gym, origins.collector].map((one) => new URL(one).origin));
  }));

  it("does not say the gym said zero when it said something else", () => visit(async (visitor) => {
    await visitor.setGymReply("We no longer hold this account.");
    await visitor.roundTrip();
    expect(await visitor.text("#ending")).toBe("The signed date closed it.");
  }));
});
