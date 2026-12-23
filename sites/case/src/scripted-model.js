// A rule-based stand-in for a model. It recognises each agent by its tools and each step
// by the button's exact message, calls the tool that agent needs, then writes fixed text.
import { ISSUED, STEP_MESSAGES, explainDecision, explainReply, explainStatement, explainStatus } from "../public/lib/wording.js";

const ASK = "What does the front desk say about the current member's account?";
const ISSUE = "Please issue a signed payment statement for the current case.";
const SUBMIT = "Please take the signed statement for the current case.";
const UNKNOWN = "No real AI model is answering here. This script only follows the step buttons. To ask your own questions, add your own API key in AI model settings.";

/**
 * @param {{messages: object[], tools?: object[]}} body An OpenAI chat request.
 * @returns {{content: string} | {toolCall: {name: string, args: object}}}
 */
export function answer({ messages, tools = [] }) {
  const names = tools.map((tool) => tool.function?.name);
  const start = messages.findLastIndex((message) => message.role === "user");
  const request = textOf(messages[start]);
  const results = messages.slice(start + 1).filter((message) => message.role === "tool").map(textOf).map(unwrap);
  const has = (name) => names.includes(name);

  if (has("gym_desk")) return caseAgent(request, results);
  for (const partner of ["gym_net", "collector_net"]) {
    if (has(partner)) return results.length ? { content: results.at(-1) } : call(partner, { request });
  }
  if (has("website_issue_statement")) {
    return results.length ? { content: reportAction(results.at(-1)) } : call(request.includes(ISSUE) ? "website_issue_statement" : "website_front_desk_reply");
  }
  if (has("website_submit_statement")) {
    return results.length ? { content: reportAction(results.at(-1)) } : call(request.includes(SUBMIT) ? "website_submit_statement" : "website_read_requirements");
  }
  return { content: UNKNOWN };
}

function caseAgent(request, results) {
  const step = Object.keys(STEP_MESSAGES).find((key) => request.trim() === STEP_MESSAGES[key]);
  const last = results.at(-1);
  if (step === "1") {
    if (results.length === 0) return call("website_read_case");
    if (results.length === 1) return call("gym_desk", { request: ASK });
    const reply = last.match(/^FRONT DESK: "([\s\S]*)"$/);
    return { content: reply ? explainReply(reply[1]) : failed("The gym did not answer.", last) };
  }
  if (step === "2") {
    if (!last) return call("gym_desk", { request: ISSUE });
    return { content: last.startsWith(ISSUED) ? explainStatement(last) : failed("No statement arrived.", last) };
  }
  if (step === "3") {
    if (!last) return call("collector_desk", { request: SUBMIT });
    const decision = last.match(/^DECISION ([A-Z_]+): ([\s\S]*)$/);
    return { content: decision ? explainDecision(decision[2], decision[1]) : failed("The statement was not submitted.", last) };
  }
  if (step === "4") {
    if (!last) return call("website_read_case");
    return { content: explainStatus(parse(last)?.result?.status) };
  }
  return { content: UNKNOWN };
}

// A company's agent passes on its action's result in a form the case agent above reads.
function reportAction(text) {
  const result = parse(text)?.result;
  if (!result) return text;
  if (result.ok === false) return result.reason;
  if (result.reply) return `FRONT DESK: "${result.reply}"`;
  if (result.code) return `DECISION ${result.code}: ${result.message}`;
  if (result.requirements) return result.requirements.map((one) => one.text).join(" ");
  return result.message;
}

function failed(what, detail) {
  return `${what} ${detail} You can run this step again.`;
}

function call(name, args = {}) {
  return { toolCall: { name, args } };
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// The runtime wraps an agent's reply to another agent as {"cruse":1,"text":"…"}.
function unwrap(text) {
  const envelope = parse(text);
  return envelope?.cruse === 1 && typeof envelope.text === "string" ? unwrap(envelope.text) : text;
}

function textOf(message) {
  const content = message?.content;
  if (Array.isArray(content)) return content.map((part) => part.text || "").join("");
  return typeof content === "string" ? content : "";
}
