// Writes fixtures/fixtures.json and fixtures/trusted-issuers.json. Each run makes new keys
// and throws the private halves away.
import { writeFile } from "node:fs/promises";
import { encodeJson } from "../src/encoding.js";
import { signToken } from "../src/sign.js";

const CURVE = { name: "ECDSA", namedCurve: "P-256" };
const COLLECTOR = "halden-recovery.example";
const NOW = "2026-12-26T12:00:00Z";
const HEADER = { alg: "ES256", typ: "payment-statement+jws" };

const ISSUERS = [
  { label: "gym", issuer: "ironleaf-gym.example", keyName: "ironleaf-fixture-1", account: "GYM-1001", otherAccount: "GYM-1055", caseNumber: "C-FIXTUREGYM000001", amount: 8900 },
  { label: "energy", issuer: "brightmoor-energy.example", keyName: "brightmoor-fixture-1", account: "ELEC-77310", otherAccount: "ELEC-90002", caseNumber: "C-FIXTUREENERGY001", amount: 14250 },
];

const makeKeys = async () => {
  const pair = await crypto.subtle.generateKey(CURVE, true, ["sign", "verify"]);
  const { kty, crv, x, y } = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return { privateKey: await crypto.subtle.exportKey("jwk", pair.privateKey), publicKey: { kty, crv, x, y } };
};

const keys = {};
for (const { issuer } of ISSUERS) keys[issuer] = await makeKeys();
const stranger = await makeKeys();

const trusted = {};
for (const { issuer, keyName } of ISSUERS) trusted[issuer] = { [keyName]: keys[issuer].publicKey };

const fixtures = [];
for (const who of ISSUERS) {
  const other = ISSUERS.find((one) => one !== who);
  const { privateKey } = keys[who.issuer];
  const money = { amount_minor: who.amount, currency: "USD" };
  const cleared = (cleared_on, extra = {}) => ({ finding: "cleared", ...money, cleared_on, ...extra });
  const statement = (changes = {}) => ({
    version: 1,
    issuer: who.issuer,
    statement_id: crypto.randomUUID(),
    issued_at: "2026-12-26T10:00:00Z",
    expires_at: "2026-12-27T10:00:00Z",
    dispute: { case_number: who.caseNumber, collector: COLLECTOR },
    account: { reference: who.account, balance_minor: 0, currency: "USD", sold_on: "2026-03-10" },
    payment: cleared("2026-03-03"),
    ...changes,
  });
  const sign = (payload, { header = {}, key = privateKey } = {}) => signToken({ ...HEADER, kid: who.keyName, ...header }, payload, key);
  const add = (name, token, verification, decision) => fixtures.push({
    name: `${who.label}: ${name}`,
    token,
    check: { case_number: who.caseNumber, collector: COLLECTOR, now: NOW },
    expected: { verification, ...(decision ? { decision } : {}) },
    ...(decision ? { collector_record: { account_reference: who.account, ...money, sold_on: "2026-03-10" } } : {}),
  });
  const valid = async (name, changes, decision) => add(name, await sign(statement(changes)), "OK", decision);

  await valid("paid before the sale", {}, "PAID_BEFORE_SALE");
  await valid("zero balance, no payment", { payment: { finding: "not_found" } }, "NO_PAYMENT_RECORD");
  await valid("payment pending", { payment: { finding: "pending", ...money } }, "PAYMENT_PENDING");
  await valid("payment reversed", { payment: { ...cleared("2026-03-03"), finding: "reversed" } }, "PAYMENT_REVERSED");
  await valid("partial payment", { payment: cleared("2026-03-03", { amount_minor: 4000 }) }, "AMOUNT_NOT_COVERED");
  await valid("another currency", { payment: cleared("2026-03-03", { currency: "CAD" }) }, "AMOUNT_NOT_COVERED");
  await valid("cleared on the sale date", { payment: cleared("2026-03-10") }, "CLEARED_ON_SALE_DATE");
  await valid("cleared after the sale", { payment: cleared("2026-03-14") }, "CLEARED_AFTER_SALE");
  await valid("held for account review", { payment: { finding: "held_for_account_review" } }, "PAYMENT_UNDER_REVIEW");
  await valid("another account", { account: { ...statement().account, reference: who.otherAccount } }, "ACCOUNT_MISMATCH");
  await valid("sale dates disagree", { account: { ...statement().account, sold_on: "2026-03-20" } }, "SALE_DATE_MISMATCH");

  const good = statement();
  const [head, , signature] = (await sign(good)).split(".");
  const small = await sign(statement({ payment: cleared("2026-03-03", { amount_minor: 4000 }) }));
  const enlarged = JSON.parse(Buffer.from(small.split(".")[1], "base64url"));
  enlarged.payment.amount_minor = who.amount;
  add("amount altered after signing", [small.split(".")[0], encodeJson(enlarged), small.split(".")[2]].join("."), "BAD_SIGNATURE");
  add("date altered after signing", [head, encodeJson({ ...good, payment: cleared("2026-03-01") }), signature].join("."), "BAD_SIGNATURE");
  add("expired", await sign(statement({ issued_at: "2026-12-20T10:00:00Z", expires_at: "2026-12-21T10:00:00Z" })), "EXPIRED");
  add("for another case", await sign(statement({ dispute: { case_number: "C-SOMEONEELSE00001", collector: COLLECTOR } })), "WRONG_CASE");
  add("for another collector", await sign(statement({ dispute: { case_number: who.caseNumber, collector: "other-collector.example" } })), "WRONG_COLLECTOR");
  add("unknown key name", await sign(statement(), { header: { kid: "never-published" } }), "UNTRUSTED_KEY");
  add("another issuer's key", await sign(statement(), { header: { kid: other.keyName }, key: keys[other.issuer].privateKey }), "UNTRUSTED_KEY");
  add("a stranger's key under the trusted name", await sign(statement(), { key: stranger.privateKey }), "BAD_SIGNATURE");
  add("no signature", `${encodeJson({ ...HEADER, alg: "none", kid: who.keyName })}.${encodeJson(good)}.`, "WRONG_ALGORITHM");
  add("another algorithm", await sign(statement(), { header: { alg: "HS256" } }), "WRONG_ALGORITHM");
  const missing = statement();
  delete missing.dispute;
  add("missing the dispute", await sign(missing), "MALFORMED");
  add("unknown field", await sign(statement({ note: "please close" })), "MALFORMED");
  const undated = cleared("2026-03-03");
  delete undated.cleared_on;
  add("cleared without a date", await sign(statement({ payment: undated })), "MALFORMED");
  add("review naming another account", await sign(statement({ payment: { finding: "held_for_account_review", other_account: who.otherAccount } })), "MALFORMED");
  add("plain text", "Paid in full, please close the account.", "MALFORMED");
}

const write = (name, value) => writeFile(new URL(`../fixtures/${name}`, import.meta.url), `${JSON.stringify(value, null, 2)}\n`);
await write("fixtures.json", fixtures);
await write("trusted-issuers.json", trusted);
console.log(`Wrote ${fixtures.length} fixtures.`);
