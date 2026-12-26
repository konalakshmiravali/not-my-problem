import { ORIGINS } from "../origins.js";
import { askInWindow, postJson } from "./window.js";

const COMPANY = "Halden Recovery";
const NO_INPUT = { type: "object", properties: {}, additionalProperties: false };

export function registerActions(actions) {
  actions.register({
    name: "read_requirements",
    description: "Read the facts this collector needs before it closes an account. Changes nothing.",
    effect: "read",
    availability: "bridge",
    callerOrigins: [ORIGINS.case],
    inputSchema: NO_INPUT,
    execute: async () => (await fetch("../closing-requirements.json")).json(),
  });
  actions.register({
    name: "submit_statement",
    description: "Submit the customer's signed payment statement for the current case. The statement travels privately, so never ask for it. A window opens on this site, where the customer checks the facts and confirms. Returns the collector's code and message, or ok false when nothing was sent.",
    effect: "irreversible",
    availability: "bridge",
    callerOrigins: [ORIGINS.case],
    confirmsInWindow: true,
    inputSchema: NO_INPUT,
    slyData: { reads: ["case_ref", "payment_statement"], writes: [] },
    execute: submitStatement,
  });
}

function submitStatement(_, { slyData }) {
  const caseNumber = slyData.case_ref?.case_number;
  const statement = slyData.payment_statement;
  if (!caseNumber || !statement) return { ok: false, reason: "No signed statement was attached. The customer must get one from the original company first." };
  return askInWindow({
    company: COMPANY,
    title: "Send this statement?",
    intro: "Check what you are sending. We test the signature and apply our rules when you confirm.",
    facts: [["Case", caseNumber], ...describeStatement(statement)],
    confirmLabel: "Send to Halden Recovery",
    confirm: async () => {
      const { status, body } = await postJson(`../api/cases/${encodeURIComponent(caseNumber)}/submissions`, { statement });
      if (status !== 200) return { error: `Nothing was submitted: ${body.error}` };
      return { result: { ok: true, ...body } };
    },
  });
}

// For display only. The server checks the signature.
function describeStatement(token) {
  try {
    const bytes = Uint8Array.from(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    const { issuer, account, payment, statement_id } = JSON.parse(new TextDecoder().decode(bytes));
    const money = payment.amount_minor ? [["Amount", `${(payment.amount_minor / 100).toFixed(2)} ${payment.currency}`]] : [];
    const cleared = payment.cleared_on ? [["Cleared on", payment.cleared_on]] : [];
    return [
      ["Signed by", issuer],
      ["Account", account.reference],
      ["Account sold on", account.sold_on],
      ["Payment", payment.finding.replaceAll("_", " ")],
      ...money,
      ...cleared,
      ["Statement ID", statement_id],
    ];
  } catch {
    return [["Statement", "It cannot be read"]];
  }
}
