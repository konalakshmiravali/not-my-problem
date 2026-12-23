// The case site's own action. The runtime loads this file.
import { readCase, readRequirements, savedCase } from "./lib/case-api.js";
import { describeStatus } from "./lib/status.js";

export function registerActions(actions) {
  actions.register({
    name: "read_case",
    description: "Read the visitor's case from the collector's record now: its status, the debt, and the published requirements for closing the account. Changes nothing.",
    effect: "read",
    availability: "local-only",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: readCurrentCase,
  });
}

async function readCurrentCase() {
  const saved = savedCase();
  if (!saved) return { ok: false, reason: "No case is open on this page." };
  const [record, requirements] = await Promise.all([readCase(saved.caseNumber), readRequirements()]);
  if (!record) return { ok: false, reason: "The collector has no such case." };
  return { ok: true, status: record.status, status_shown: describeStatus(record.status).label, case_number: record.case_number, debt: record.debt, requirements };
}
