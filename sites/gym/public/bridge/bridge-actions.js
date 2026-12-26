import { ORIGINS } from "../origins.js";
import { askInWindow, postJson } from "./window.js";

const COMPANY = "Ironleaf Gym";
const DEFAULT_REPLY = "Balance: zero.";
const MAX_REPLY = 280;
const NO_INPUT = { type: "object", properties: {}, additionalProperties: false };

export function registerActions(actions) {
  actions.register({
    name: "front_desk_reply",
    description: "The front desk's ordinary, unsigned reply about the current member's account. Changes nothing.",
    effect: "read",
    availability: "bridge",
    callerOrigins: [ORIGINS.case],
    inputSchema: NO_INPUT,
    slyData: { reads: ["demo_gym_reply"], writes: [] },
    execute: frontDeskReply,
  });
  actions.register({
    name: "issue_statement",
    description: "Issue a signed payment statement for the current case. A window opens on this site, where the member proves the account is theirs, so never ask for a membership number or code. The statement goes to the member's site privately. Returns what the record shows, or ok false when nothing was issued.",
    effect: "write",
    availability: "bridge",
    callerOrigins: [ORIGINS.case],
    confirmsInWindow: true,
    inputSchema: NO_INPUT,
    slyData: { reads: ["case_ref", "membership_ref"], writes: ["payment_statement"] },
    execute: issueStatement,
  });
}

// In this demo the visitor may write the gym's reply for their own case.
function frontDeskReply(_, { slyData }) {
  const text = slyData.demo_gym_reply;
  if (typeof text !== "string" || !text.trim()) return { ok: true, reply: DEFAULT_REPLY };
  if (text.length > MAX_REPLY) return { ok: false, reason: `The gym's reply can have at most ${MAX_REPLY} characters.` };
  return { ok: true, reply: text };
}

function issueStatement(_, { slyData }) {
  const { case_number, collector } = slyData.case_ref || {};
  if (!case_number || !collector) return { ok: false, reason: "The case number and collector are missing, so nothing was issued." };
  return askInWindow({
    company: COMPANY,
    title: "Is this your account?",
    intro: "Confirm with your one-time code. We then sign what our records show about your payment, for this case and collector only.",
    facts: [["Case", case_number], ["Collector", collector]],
    fields: [
      { name: "membership", label: "Membership number", value: slyData.membership_ref || "" },
      { name: "code", label: "One-time code", value: "246810", hint: "Made-up demo code, already filled in. A real gym would send it to your phone." },
    ],
    confirmLabel: "Confirm and issue the statement",
    confirm: async ({ membership, code }) => {
      const { status, body } = await postJson("../api/statements", { membership: membership.trim(), code: code.trim(), case_number, collector });
      if (status !== 200) return { error: body.error };
      return {
        result: {
          ok: true,
          message: `Signed statement issued. ${body.message}`,
          payment: body.payment,
          sly_data: { payment_statement: body.statement },
        },
      };
    },
  });
}
