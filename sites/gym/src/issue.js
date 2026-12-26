import { signStatement } from "@not-my-problem/payment-statement/sign";
import { GYM } from "@not-my-problem/demo-cases/companies.js";
import { DEMO_CODE, GYM_RECORDS } from "@not-my-problem/demo-cases/gym-records.js";

const VALID_FOR_MS = 24 * 60 * 60 * 1000;

// Signs what the gym's record shows, once the membership number and code match.
export async function issueStatement({ membership, code, case_number, collector }, key, now = new Date()) {
  const record = Object.hasOwn(GYM_RECORDS, membership) ? GYM_RECORDS[membership] : null;
  if (!record || code !== DEMO_CODE) return { ok: false, error: "That membership number and code do not match. Nothing was issued." };
  const statement = {
    version: 1,
    issuer: GYM.id,
    statement_id: crypto.randomUUID(),
    issued_at: now.toISOString(),
    expires_at: new Date(now.getTime() + VALID_FOR_MS).toISOString(),
    dispute: { case_number, collector },
    account: record.account,
    payment: record.payment, // never record.staffOnly
  };
  return { ok: true, statement: await signStatement(statement, key), payment: record.payment, message: describeFinding(record.payment) };
}

function describeFinding({ finding, amount_minor, currency, cleared_on }) {
  const amount = `${(amount_minor / 100).toFixed(2)} ${currency}`;
  const text = {
    cleared: `A payment of ${amount} cleared on ${cleared_on}.`,
    pending: `A payment of ${amount} is pending and has not cleared.`,
    reversed: `A payment of ${amount} cleared on ${cleared_on} and was then reversed.`,
    not_found: "There is no record of a payment.",
    held_for_account_review: "Gym staff must check this payment before the gym can say more.",
  };
  return text[finding];
}
