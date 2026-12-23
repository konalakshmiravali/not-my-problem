import { DurableObject } from "cloudflare:workers";
import { verifyStatement } from "@not-my-problem/payment-statement";
import { COLLECTOR_RECORDS } from "@not-my-problem/demo-cases/collector-records.js";
import { STATUS, decide } from "./decide.js";

const LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

// One case. Only this object writes the case's status.
export class CaseRecord extends DurableObject {
  async open(caseNumber, situation) {
    if (this.#read()) throw new Error("This case already exists.");
    this.ctx.storage.kv.put("case", {
      case_number: caseNumber,
      debt: COLLECTOR_RECORDS[situation],
      status: STATUS.UNPAID,
      decision: null,
    });
    await this.ctx.storage.setAlarm(Date.now() + LIFETIME_MS);
    return this.view();
  }

  // What the customer may see, or null when there is no such case.
  view() {
    const record = this.#read();
    if (!record) return null;
    const { case_number, debt, status } = record;
    return { case_number, collector: this.env.COLLECTOR_ID, debt, status };
  }

  async submit(token) {
    const record = this.#read();
    if (!record) return null;
    const check = await verifyStatement(token, {
      trustedIssuers: this.env.TRUSTED_ISSUERS,
      caseNumber: record.case_number,
      collector: this.env.COLLECTOR_ID,
    });
    if (!check.ok) {
      return { accepted: false, code: check.reason, requirement: "signed_statement", message: `Not closed. ${check.detail}`, repeat: false };
    }
    const { statement } = check;
    // Verifying waits, so another submission may have finished. Read again, then decide
    // and write in one transaction.
    return this.ctx.storage.transactionSync(() => {
      const current = this.#read();
      if (!current) return null;
      const key = `decision:${statement.issuer}:${statement.statement_id}`;
      const earlier = this.ctx.storage.kv.get(key);
      if (earlier) return { ...earlier, repeat: true };
      if (current.status === STATUS.CLOSED) return { ...current.decision, repeat: true };
      const { status, ...outcome } = decide(statement, current.debt);
      const decision = { accepted: true, ...outcome };
      this.ctx.storage.kv.put(key, decision);
      this.ctx.storage.kv.put("case", { ...current, status, decision });
      return { ...decision, repeat: false };
    });
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }

  #read() {
    return this.ctx.storage.kv.get("case") ?? null;
  }
}
