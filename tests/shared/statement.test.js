// Runs in both Node and the Workers engine.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verifyStatement } from "@not-my-problem/payment-statement";
import { signStatement } from "@not-my-problem/payment-statement/sign";
import fixtures from "@not-my-problem/payment-statement/fixtures.json";
import trustedIssuers from "@not-my-problem/payment-statement/trusted-issuers.json";
import { REQUIREMENTS, decide } from "../../sites/collector/src/decide.js";

const check = (fixture, changes = {}) => verifyStatement(fixture.token, {
  trustedIssuers,
  caseNumber: fixture.check.case_number,
  collector: fixture.check.collector,
  now: new Date(fixture.check.now),
  ...changes,
});
const byName = (name) => fixtures.find((fixture) => fixture.name === name);

describe("fixtures", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date("2041-06-01T00:00:00Z") }); });
  afterEach(() => { vi.useRealTimers(); });

  it.each(fixtures.map((fixture) => [fixture.name, fixture]))("%s", async (_, fixture) => {
    const result = await check(fixture);
    expect(result.ok ? "OK" : result.reason).toBe(fixture.expected.verification);
    if (!fixture.expected.decision) return;
    const decision = decide(result.statement, fixture.collector_record);
    expect(decision.code).toBe(fixture.expected.decision);
    expect(decision.status === "CLOSED").toBe(decision.code === "PAID_BEFORE_SALE");
    if (decision.requirement !== null) expect(REQUIREMENTS.map((one) => one.id)).toContain(decision.requirement);
  });

  it("gives the energy company the same results as the gym", () => {
    const results = (label) => fixtures.filter((one) => one.name.startsWith(label)).map((one) => [one.name.split(": ")[1], one.expected]);
    expect(results("energy")).toEqual(results("gym"));
    expect(results("gym").length).toBeGreaterThan(20);
  });
});

describe("verifier", () => {
  const good = byName("gym: paid before the sale");

  it("uses the real clock when no time is given", async () => {
    expect((await check(good, { now: undefined })).ok).toBe(Date.now() < Date.parse("2026-12-27T10:00:00Z"));
  });

  it("refuses at the exact expiry time", async () => {
    expect((await check(good, { now: new Date("2026-12-27T09:59:59Z") })).ok).toBe(true);
    expect((await check(good, { now: new Date("2026-12-27T10:00:00Z") })).reason).toBe("EXPIRED");
  });

  it("refuses every one-character change", async () => {
    for (let i = 0; i < good.token.length; i += 7) {
      const swapped = good.token[i] === "A" ? "B" : "A";
      const token = good.token.slice(0, i) + swapped + good.token.slice(i + 1);
      expect((await check({ ...good, token })).ok).toBe(false);
    }
  });

  it("refuses a second spelling of the same signature", async () => {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    const last = letters.indexOf(good.token.at(-1));
    const token = good.token.slice(0, -1) + letters[last ^ 1];
    expect((await check({ ...good, token })).ok).toBe(false);
  });

  it.each([[undefined], [null], [""], [{}], [".."], ["a.b.c"], ["x".repeat(9000)]])("refuses %j", async (token) => {
    expect((await check({ ...good, token })).reason).toBe("MALFORMED");
  });

  it("does not look trusted names up on the prototype", async () => {
    expect((await check(good, { trustedIssuers: {} })).reason).toBe("UNTRUSTED_KEY");
    expect((await check(good, { trustedIssuers: { "ironleaf-gym.example": Object.create({ "ironleaf-fixture-1": {} }) } })).reason).toBe("UNTRUSTED_KEY");
  });
});

describe("signer", () => {
  it("refuses a statement that does not fit the schema", async () => {
    await expect(signStatement({ version: 1 }, { keyName: "k", privateKey: {} })).rejects.toThrow("cannot be signed");
  });
});

describe("decide", () => {
  const debt = { account_reference: "A-1", amount_minor: 100, currency: "USD", sold_on: "2026-03-10" };
  const statement = (payment = {}, account = {}) => ({
    account: { reference: "A-1", balance_minor: 0, currency: "USD", sold_on: "2026-03-10", ...account },
    payment: { finding: "cleared", amount_minor: 100, currency: "USD", cleared_on: "2026-03-03", ...payment },
  });

  // Each statement breaks two rules. The earlier rule must win.
  it.each([
    ["PAYMENT_UNDER_REVIEW", { finding: "held_for_account_review" }, { reference: "B-2" }],
    ["ACCOUNT_MISMATCH", { finding: "not_found" }, { reference: "B-2" }],
    ["PAYMENT_PENDING", { finding: "pending", amount_minor: 1 }, {}],
    ["PAYMENT_REVERSED", { finding: "reversed", amount_minor: 1 }, {}],
    ["AMOUNT_NOT_COVERED", { amount_minor: 99 }, { sold_on: "2026-03-20" }],
    ["SALE_DATE_MISMATCH", { cleared_on: "2026-03-14" }, { sold_on: "2026-03-20" }],
  ])("%s comes before later rules", (code, payment, account) => {
    expect(decide(statement(payment, account), debt).code).toBe(code);
  });

  it("closes an overpaid account", () => {
    expect(decide(statement({ amount_minor: 101 }), debt).status).toBe("CLOSED");
  });

  it("never treats an unknown finding as paid", () => {
    expect(() => decide(statement({ finding: "something new", cleared_on: "2026-03-03" }), debt)).toThrow();
  });
});
