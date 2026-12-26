import { describe, expect, it } from "vitest";
import { consentCards, recordPrivateFields, useBrowser, userMessages } from "./helpers.js";

const { origins, visit } = useBrowser();
const host = (origin) => new URL(origin).host;

describe("round trip", () => {
  it("closes the matched case only after the status read, and keeps private data private", () => visit(async (visitor) => {
    const sent = await recordPrivateFields(visitor);
    expect(await visitor.page.locator(".ns-llmbadge").innerText()).toMatch(/MOCK LLM/);
    expect(await visitor.status()).toBe("Unpaid");
    expect(visitor.requests.filter(({ url }) => !url.startsWith(origins.case))).toEqual([]); // no company before consent

    for (const [step, reply, status] of [
      [1, /"Balance: zero\."[\s\S]*when did the payment clear\?/, "Unpaid"],
      [2, /cleared on 2026-03-03/, "Unpaid"],
      [3, /PAID_BEFORE_SALE/, "Unpaid"],
      [4, /record says Closed/, "Closed"],
    ]) {
      const [messages, companies] = [await userMessages(visitor), await consentCards(visitor)];
      await visitor.step(step);
      expect(await visitor.lastReply()).toMatch(reply);
      expect(await visitor.status()).toBe(status);
      expect((await userMessages(visitor)) - messages).toBe(1);
      expect((await consentCards(visitor)) - companies).toBe(step === 4 ? 0 : 1);
    }

    const statement = await visitor.statement();
    const [header, payload, signature] = statement.split(".");
    const models = visitor.modelRequests();
    expect(models.length).toBeGreaterThan(10);
    for (const { body } of models) {
      for (const secret of [header, payload, signature, "M-2001", "246810"]) expect(body.includes(secret)).toBe(false);
    }
    expect(visitor.requests.filter(({ url }) => [header, payload, signature, "M-2001", "246810"].some((secret) => url.includes(secret)))).toEqual([]);
    // The runtime shows the statement only in its note marked private.
    const chat = visitor.page.locator("#ns-msgs");
    expect(await chat.getByText(signature).count()).toBe(1);
    expect(await chat.innerText()).toMatch(/Private to you/);

    expect(await sent()).toEqual([
      { to: host(origins.gym), via: "network", fields: ["case_ref", "demo_gym_reply", "membership_ref"] },
      { to: "front_desk_reply", via: "bridge", fields: ["demo_gym_reply"] },
      { to: host(origins.gym), via: "network", fields: ["case_ref", "demo_gym_reply", "membership_ref"] },
      { to: "issue_statement", via: "bridge", fields: ["case_ref", "membership_ref"] },
      { to: host(origins.collector), via: "network", fields: ["case_ref", "payment_statement"] },
      { to: "submit_statement", via: "bridge", fields: ["case_ref", "payment_statement"] },
    ]);
    // Nothing left this computer.
    expect(visitor.requests.filter(({ url }) => !/^(http:\/\/(127\.0\.0\.1|localhost):|blob:|data:)/.test(url))).toEqual([]);
  }));

  it("shows the first result when the same statement is sent again", () => visit(async (visitor) => {
    await visitor.step(2);
    await visitor.step(3);
    const first = await visitor.lastReply();
    await visitor.step(3);
    expect(await visitor.lastReply()).toBe(first);
    await visitor.step(4);
    expect(await visitor.status()).toBe("Closed");
  }));

  it.each([
    ["no-payment", "Unpaid", /Cannot tell paid from sold/],
    ["pending", "Unpaid", /has not cleared/],
    ["reversed", "Unpaid", /was reversed/],
    ["partial", "Unpaid", /full balance/],
    ["same-day", "Staff review", /day of the sale/],
    ["after-sale", "Unpaid", /after the account was sold/],
  ])("ends %s as %s", (situation, status, reason) => visit(async (visitor) => {
    await visitor.newCase(situation);
    await visitor.roundTrip();
    expect(await visitor.status()).toBe(status);
    expect(await visitor.page.isVisible("#ending")).toBe(false);
    expect(await visitor.page.locator("#ns-msgs").innerText()).toMatch(reason);
  }));

  it("never shows the other account's number to the customer or the collector", () => visit(async (visitor) => {
    await visitor.newCase("different-account");
    await visitor.roundTrip();
    expect(await visitor.status()).toBe("Unpaid");
    expect(await visitor.page.isVisible("#ending")).toBe(false);
    expect(await visitor.page.locator("#ns-msgs").innerText()).toMatch(/staff must check/);
    const payload = Buffer.from((await visitor.statement()).split(".")[1], "base64url").toString();
    expect(payload).toContain("held_for_account_review");
    const texts = [payload, await visitor.page.content(), ...visitor.requests.map((one) => one.url + one.body), ...await Promise.all(visitor.responses.map((one) => one.text))];
    expect(texts.length).toBeGreaterThan(50);
    // The whole number, because random IDs contain "1018" by chance.
    expect(texts.filter((text) => /GYM\W{0,3}1018/i.test(text))).toEqual([]);
    // It is on the staff panel.
    await visitor.page.goto(`${origins.gym}/staff`);
    expect(await visitor.text("main")).toContain("Do accounts GYM-1008 and GYM-1018 belong to the same member?");
  }));
});

describe("company windows", () => {
  it("show what the visitor is agreeing to", () => visit(async (visitor) => {
    const caseNumber = await visitor.caseNumber();
    const seen = {};
    const look = (name) => async (window) => {
      seen[name] = { origin: new URL(window.url()).origin, text: await window.innerText("main") };
      await window.click("#confirm").catch(() => {});
    };
    await visitor.step(2, { inWindow: look("gym") });
    await visitor.step(3, { inWindow: look("collector") });
    expect(seen.gym.origin).toBe(origins.gym);
    expect(seen.gym.text).toContain(caseNumber);
    expect(seen.gym.text).toContain("halden-recovery.example");
    expect(seen.gym.text).toContain("Made-up demo code");
    expect(seen.collector.origin).toBe(origins.collector);
    for (const fact of [caseNumber, "GYM-1001", "89.00 USD", "2026-03-03", "ironleaf-gym.example"]) expect(seen.collector.text).toContain(fact);
  }));
});
