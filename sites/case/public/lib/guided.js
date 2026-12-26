// The guided run: the same company windows and decisions, with no model.
import { ActionBridgeClient } from "../runtime/action-transport.js";
import { COLLECTOR, GYM } from "./companies.js";
import { ORIGINS } from "../origins.js";

async function callCompany(origin, name, { inWindow, privateData }) {
  const client = new ActionBridgeClient(`${origin}/bridge/action-bridge.html`, origin === ORIGINS.gym ? GYM.name : COLLECTOR.name);
  try {
    await client.connect(inWindow);
    const result = await client.request("execute", { name, args: {}, requestId: crypto.randomUUID(), slyData: privateData });
    if (!result.ok) throw new Error(result.reason);
    return result;
  } finally {
    client.dispose();
  }
}

export function askGym({ demo_gym_reply }) {
  return callCompany(ORIGINS.gym, "front_desk_reply", { inWindow: false, privateData: { demo_gym_reply } });
}

export function getStatement({ case_ref, membership_ref }) {
  return callCompany(ORIGINS.gym, "issue_statement", { inWindow: true, privateData: { case_ref, membership_ref } });
}

export function sendStatement({ case_ref, payment_statement }) {
  return callCompany(ORIGINS.collector, "submit_statement", { inWindow: true, privateData: { case_ref, payment_statement } });
}
