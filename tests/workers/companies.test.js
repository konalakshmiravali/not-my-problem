// The gym's, collector's and case site's servers, in the Workers engine.
import { env, exports } from "cloudflare:workers";
import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { verifyStatement } from "@not-my-problem/payment-statement";
import { signStatement } from "@not-my-problem/payment-statement/sign";
import { COLLECTOR, GYM } from "@not-my-problem/demo-cases/companies.js";
import { DEMO_CODE, GYM_RECORDS } from "@not-my-problem/demo-cases/gym-records.js";
import { SITUATIONS } from "@not-my-problem/demo-cases/situations.js";
import caseSite from "../../sites/case/src/worker.js";
import collectorSite from "../../sites/collector/src/worker.js";
import { REQUIREMENTS } from "../../sites/collector/src/decide.js";
import gymSite from "../../sites/gym/src/worker.js";

const desk = exports.CaseDesk;
const membershipOf = (situation) => SITUATIONS.find((one) => one.id === situation).membership;
const post = (site, path, body, headers = { "Content-Type": "application/json" }, siteEnv = env) =>
  site.fetch(new Request(`https://site.example${path}`, { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) }), siteEnv);
const get = (site, path, siteEnv = env) => site.fetch(new Request(`https://site.example${path}`), siteEnv);

const askGym = (caseNumber, situation = "paid-before-sale", changes = {}) =>
  post(gymSite, "/api/statements", { membership: membershipOf(situation), code: DEMO_CODE, case_number: caseNumber, collector: COLLECTOR.id, ...changes });
const issue = async (...args) => (await (await askGym(...args)).json()).statement;
const submit = (caseNumber, statement) => post(collectorSite, `/api/cases/${caseNumber}/submissions`, { statement });
const submitted = async (...args) => (await submit(...args)).json();
const statusOf = async (caseNumber) => (await desk.readCase(caseNumber)).status;
const open = async (situation = "paid-before-sale") => (await desk.openCase(situation)).case_number;
const decisionsStored = (caseNumber) => runInDurableObject(env.CASES.getByName(caseNumber), (_, state) => [...state.storage.kv.list({ prefix: "decision:" })].length);
const sign = (statement) => signStatement(statement, { keyName: env.GYM_KEY_NAME, privateKey: JSON.parse(env.GYM_SIGNING_KEY) });
const payloadOf = (token) => JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));

describe("round trip on the servers", () => {
  it.each([
    ["paid-before-sale", "PAID_BEFORE_SALE", "CLOSED"],
    ["no-payment", "NO_PAYMENT_RECORD", "UNPAID"],
    ["pending", "PAYMENT_PENDING", "UNPAID"],
    ["reversed", "PAYMENT_REVERSED", "UNPAID"],
    ["partial", "AMOUNT_NOT_COVERED", "UNPAID"],
    ["same-day", "CLEARED_ON_SALE_DATE", "STAFF_REVIEW"],
    ["after-sale", "CLEARED_AFTER_SALE", "UNPAID"],
    ["different-account", "PAYMENT_UNDER_REVIEW", "UNPAID"],
  ])("%s gives %s and %s", async (situation, code, status) => {
    const caseNumber = await open(situation);
    expect(await statusOf(caseNumber)).toBe("UNPAID");
    const result = await submitted(caseNumber, await issue(caseNumber, situation));
    expect(result).toMatchObject({ accepted: true, code, repeat: false });
    if (status !== "CLOSED") expect(REQUIREMENTS.map((one) => one.id)).toContain(result.requirement);
    expect(await statusOf(caseNumber)).toBe(status);
  });
});

describe("collector", () => {
  it("keeps cases apart", async () => {
    const [first, second] = [await open(), await open()];
    expect(first).not.toBe(second);
    await submit(first, await issue(first));
    expect([await statusOf(first), await statusOf(second)]).toEqual(["CLOSED", "UNPAID"]);
  });

  it("answers 'case not found' and creates nothing for an unknown case", async () => {
    for (const unknown of ["C-AAAAA-AAAAA-AAAAA-AAAAA-AAAAA", "nonsense", "__proto__"]) {
      expect(await desk.readCase(unknown)).toBeNull();
      const response = await submit(unknown, "x.y.z");
      expect([response.status, (await response.json()).error]).toEqual([404, "case not found"]);
    }
    expect(await runInDurableObject(env.CASES.getByName("C-AAAAA-AAAAA-AAAAA-AAAAA-AAAAA"), (_, state) => [...state.storage.kv.list()].length)).toBe(0);
  });

  it("opens cases only through the service binding, and only for known situations", async () => {
    expect((await post(collectorSite, "/api/cases", { situation: "pending" })).status).toBe(404);
    expect(await desk.openCase("unknown")).toBeNull();
    expect(await desk.openCase("constructor")).toBeNull();
  });

  it("refuses unverified statements, records nothing, and still takes the real one", async () => {
    const [caseNumber, otherCase] = [await open(), await open()];
    const good = await issue(caseNumber);
    const [header, payload, signature] = good.split(".");
    const altered = [header, btoa(JSON.stringify({ ...payloadOf(good), issued_at: "2026-01-01T00:00:00Z" })).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, ""), signature].join(".");
    const expired = await sign({ ...payloadOf(good), issued_at: "2026-01-01T00:00:00Z", expires_at: "2026-01-02T00:00:00Z" });
    for (const [statement, reason] of [
      [altered, "BAD_SIGNATURE"],
      [expired, "EXPIRED"],
      [await issue(otherCase), "WRONG_CASE"],
      [await issue(caseNumber, "paid-before-sale", { collector: "someone-else.example" }), "WRONG_COLLECTOR"],
      ["The debt was paid in full.", "MALFORMED"],
      [undefined, "MALFORMED"],
      [payload, "MALFORMED"],
    ]) {
      expect(await submitted(caseNumber, statement)).toMatchObject({ accepted: false, code: reason, requirement: "signed_statement" });
    }
    expect(await statusOf(caseNumber)).toBe("UNPAID");
    expect(await decisionsStored(caseNumber)).toBe(0);
    expect((await submitted(caseNumber, good)).code).toBe("PAID_BEFORE_SALE");
  });

  it("decides once for simultaneous and later repeats", async () => {
    const caseNumber = await open();
    const statement = await issue(caseNumber);
    const results = await Promise.all(Array.from({ length: 8 }, () => submitted(caseNumber, statement)));
    results.push(await submitted(caseNumber, statement));
    expect(new Set(results.map(({ repeat, ...rest }) => JSON.stringify(rest))).size).toBe(1);
    expect(results.filter((one) => !one.repeat)).toHaveLength(1);
    expect(await decisionsStored(caseNumber)).toBe(1);
  });

  it("returns the closed result for a reissued statement and changes nothing", async () => {
    const caseNumber = await open();
    const [first, second] = [await issue(caseNumber), await issue(caseNumber)];
    expect(payloadOf(first).statement_id).not.toBe(payloadOf(second).statement_id);
    expect(payloadOf(first).payment).toEqual(payloadOf(second).payment);
    await submit(caseNumber, first);
    expect(await submitted(caseNumber, second)).toMatchObject({ code: "PAID_BEFORE_SALE", repeat: true });
    expect(await decisionsStored(caseNumber)).toBe(1);
    expect(await statusOf(caseNumber)).toBe("CLOSED");
  });

  it("never reopens a closed case, and decides afresh for one that is not closed", async () => {
    const caseNumber = await open("pending");
    const pending = await issue(caseNumber, "pending");
    expect((await submitted(caseNumber, pending)).code).toBe("PAYMENT_PENDING");
    const cleared = await sign({ ...payloadOf(pending), statement_id: crypto.randomUUID(), payment: { finding: "cleared", amount_minor: 8900, currency: "USD", cleared_on: "2026-03-03" } });
    expect((await submitted(caseNumber, cleared)).code).toBe("PAID_BEFORE_SALE");
    expect(await submitted(caseNumber, pending)).toMatchObject({ code: "PAYMENT_PENDING", repeat: true });
    expect(await statusOf(caseNumber)).toBe("CLOSED");
  });

  it("refuses bodies that are not small JSON objects", async () => {
    const caseNumber = await open();
    expect((await post(collectorSite, `/api/cases/${caseNumber}/submissions`, "{}", { "Content-Type": "text/plain" })).status).toBe(400);
    expect((await post(collectorSite, `/api/cases/${caseNumber}/submissions`, "[]")).status).toBe(400);
    expect((await submit(caseNumber, "x".repeat(20_000))).status).toBe(400);
  });

  it("publishes its requirements", async () => {
    const response = await get(collectorSite, "/closing-requirements.json");
    expect((await response.json()).requirements).toEqual(REQUIREMENTS);
  });

  it("deletes a case after seven days", async () => {
    const caseNumber = await open();
    const stub = env.CASES.getByName(caseNumber);
    const due = await runInDurableObject(stub, (_, state) => state.storage.getAlarm());
    expect(Math.abs(due - Date.now() - 7 * 86_400_000)).toBeLessThan(60_000);
    expect(await runDurableObjectAlarm(stub)).toBe(true);
    expect(await desk.readCase(caseNumber)).toBeNull();
  });
});

describe("gym", () => {
  it("issues a statement tied to one case and collector", async () => {
    const caseNumber = await open();
    const token = await issue(caseNumber);
    const expected = { trustedIssuers: env.TRUSTED_ISSUERS, caseNumber, collector: COLLECTOR.id };
    expect((await verifyStatement(token, expected)).keyName).toBe(env.GYM_KEY_NAME);
    expect((await verifyStatement(token, { ...expected, caseNumber: "C-OTHER" })).reason).toBe("WRONG_CASE");
    expect((await verifyStatement(token, { ...expected, collector: "other.example" })).reason).toBe("WRONG_COLLECTOR");
  });

  it.each([[{ code: "000000" }], [{ code: undefined }], [{ membership: "M-9999" }], [{ membership: "__proto__" }]])("issues nothing for %j", async (changes) => {
    const response = await askGym("C-1", "paid-before-sale", changes);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: expect.stringContaining("do not match") });
  });

  it("refuses a request without a usable case number", async () => {
    expect((await askGym("", "paid-before-sale")).status).toBe(400);
    expect((await askGym("<b>", "paid-before-sale")).status).toBe(400);
  });

  it.each(SITUATIONS.map((one) => [one.id, one.membership]))("signs exactly what its record shows for %s", async (situation, membership) => {
    const { account, payment } = payloadOf(await issue("C-1", situation));
    expect({ account, payment }).toEqual({ account: GYM_RECORDS[membership].account, payment: GYM_RECORDS[membership].payment });
  });

  it("shows the other account number only on the staff panel", async () => {
    const panel = await (await get(gymSite, "/staff")).text();
    expect(panel).toContain("Do accounts GYM-1008 and GYM-1018 belong to the same member?");
    const response = await (await askGym("C-1", "different-account")).json();
    const keys = await (await get(gymSite, "/.well-known/payment-statement-keys.json")).json();
    expect(JSON.stringify([response, payloadOf(response.statement), keys])).not.toMatch(/GYM\W{0,3}1018/i);
    expect(keys).toEqual({ issuer: GYM.id, keys: { [env.GYM_KEY_NAME]: env.GYM_PUBLIC_KEY } });
  });
});

describe("case site server", () => {
  const caseEnv = (allowed = true) => ({ COLLECTOR: desk, NEW_CASE_LIMIT: { limit: async () => ({ success: allowed }) } });
  const openHere = (body, allowed) => post(caseSite, "/api/cases", body, undefined, caseEnv(allowed));

  it("opens a case and passes the collector's record through unchanged, uncached", async () => {
    const created = await openHere({ situation: "pending" });
    expect(created.status).toBe(201);
    const { case_number } = await created.json();
    const response = await get(caseSite, `/api/cases/${case_number}`, caseEnv());
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(await desk.readCase(case_number));
  });

  it("refuses too many cases, unknown situations and unknown case numbers", async () => {
    expect((await openHere({ situation: "pending" }, false)).status).toBe(429);
    expect((await openHere({ situation: "nope" })).status).toBe(400);
    expect((await get(caseSite, "/api/cases/C-NOPE", caseEnv())).status).toBe(404);
  });

  it("passes on the published requirements", async () => {
    expect((await (await get(caseSite, "/api/requirements", caseEnv())).json()).requirements).toEqual(REQUIREMENTS);
  });
});
