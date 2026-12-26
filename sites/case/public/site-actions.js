// The case site's own actions. The runtime loads this file.
import { readCase, readRequirements, savedCase } from "./lib/case-api.js";
import { lastAnswer } from "./lib/company-answers.js";
import { describeStatus } from "./lib/status.js";

const NO_INPUT = { type: "object", properties: {}, additionalProperties: false };

export function registerActions(actions) {
  actions.register({
    name: "read_case",
    description: "Read the visitor's case from the collector's record now: its status, the debt, and the published requirements for closing the account. Changes nothing.",
    effect: "read",
    availability: "local-only",
    inputSchema: NO_INPUT,
    execute: readCurrentCase,
  });
  actions.register({
    name: "read_company_answer",
    description: "Read the exact answer the gym or the collector gave to this message, as its own site returned it. Call it after a company desk answers, and take every quote, date, amount and code from it. Changes nothing.",
    effect: "read",
    availability: "local-only",
    inputSchema: NO_INPUT,
    execute: () => lastAnswer(),
  });
}

async function readCurrentCase() {
  const saved = savedCase();
  if (!saved) return { ok: false, reason: "No case is open on this page." };
  const [record, requirements] = await Promise.all([readCase(saved.caseNumber), readRequirements()]);
  if (!record) return { ok: false, reason: "The collector has no such case." };
  return { ok: true, status: record.status, status_shown: describeStatus(record.status).label, case_number: record.case_number, debt: record.debt, requirements };
}
