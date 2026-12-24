// A rule-based stand-in for a model. It recognises each agent by its tools and each step
// by the suggested message's exact words, calls the tool that agent needs, then writes fixed text.
import { STEP_MESSAGES, explainDecision, explainReply, explainStatement, explainStatus } from "../public/lib/wording.js";

const ASK = "What does the front desk say about the current member's account?";
const ISSUE = "Please issue a signed payment statement for the current case.";
const SUBMIT = "Please take the signed statement for the current case.";
const ANSWERED = "Answered.";
const UNKNOWN = "No real AI model is answering here. This script only understands the suggested messages. To ask your own questions, add your own API key in AI model settings.";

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
    if (has(partner)) return results.length ? { content: reportAnswered(results.at(-1)) } : call(partner, { request });
  }
  if (has("website_issue_statement")) {
    return results.length ? { content: reportAction(results.at(-1)) } : call(request.includes(ISSUE) ? "website_issue_statement" : "website_front_desk_reply");
  }
  if (has("website_submit_statement")) {
    return results.length ? { content: reportAction(results.at(-1)) } : call(request.includes(SUBMIT) ? "website_submit_statement" : "website_read_requirements");
  }
  return { content: UNKNOWN };
}

const DESK_STEPS = {
  1: { before: ["website_read_case"], desk: "gym_desk", request: ASK, problem: "The gym did not answer.", explain: (words) => explainReply(words) },
  2: { before: [], desk: "gym_desk", request: ISSUE, problem: "No statement arrived.", explain: (words) => explainStatement(words) },
  3: { before: [], desk: "collector_desk", request: SUBMIT, problem: "The statement was not submitted.", explain: (words) => explainDecision(words) },
};

function caseAgent(request, results) {
  const step = Object.keys(STEP_MESSAGES).find((key) => request.trim() === STEP_MESSAGES[key]);
  if (step === "4") {
    return results.length ? { content: explainStatus(parse(results[0])?.result?.status) } : call("website_read_case");
  }
  if (!step) return { content: UNKNOWN };
  const { before, desk, request: ask, problem, explain } = DESK_STEPS[step];
  if (results.length < before.length) return call(before[results.length]);
  const [report, exact] = results.slice(before.length);
  if (report === undefined) return call(desk, { request: ask });
  if (!report.startsWith(ANSWERED)) return { content: failed(problem, report) };
  if (exact === undefined) return call("website_read_company_answer");
  const answer = parse(exact)?.result;
  return { content: answer?.ok ? explain(answer.exact_words) : failed(problem, answer?.reason || "") };
}

// A company's own agent passes on its action's result.
function reportAction(text) {
  const result = parse(text)?.result;
  if (!result) return text;
  if (result.ok === false) return `NOT DONE: ${result.reason}`;
  if (result.requirements) return result.requirements.map((one) => one.text).join(" ");
  return `DONE: ${result.reply ?? result.message}`;
}

// The case site's desk for that company says only whether it answered.
function reportAnswered(text) {
  return text.startsWith("DONE: ") ? ANSWERED : text.replace(/^NOT DONE: /, "");
}

function failed(what, detail) {
  return `${what} ${detail} You can ask again.`;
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
