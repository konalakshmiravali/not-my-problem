// Answers the page in the model provider's place, inside the browser, so that the real take
// can be rehearsed for free.
import { answer as scripted } from "../../sites/case/src/scripted-model.js";

// The real model words its answers differently each time, so the rehearsals differ in length.
const WORDS = {
  normal: (text) => text.replace(/^The gym says: "Balance: zero\."[\s\S]*/, 'The gym says: "Balance: zero." This can mean the account was paid or that it was sold. The reply is unsigned, so the collector still needs a signed statement from the gym.\nWhen did the payment clear?'),
  long: (text) => `${text} I will wait for you before I contact anyone else, and I will show you each company's exact words so that you can compare them with mine.\n\nWhen did the payment clear?`,
  short: (text) => text.split(". ")[0],
  fail: (text) => text,
};
export const REHEARSALS = Object.keys(WORDS);

export async function standIn(kind, route) {
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  const request = route.request();
  if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
  if (request.url().endsWith("/models")) return route.fulfill({ headers, json: { data: [{ id: "openai/gpt-oss-120b" }] } });
  const body = request.postDataJSON();
  await new Promise((resolve) => setTimeout(resolve, 400 + Math.random() * 900));
  const asked = body.messages.findLast((message) => message.role === "user")?.content || "";
  if (kind === "fail" && JSON.stringify(asked).includes("signed")) return route.fulfill({ status: 429, headers, json: { error: { message: "Too many requests" } } });
  const { content = null, toolCall } = scripted(body);
  const front = body.tools?.some((tool) => tool.function.name === "gym_desk");
  const delta = toolCall
    ? { role: "assistant", tool_calls: [{ index: 0, id: `call_${Math.random().toString(36).slice(2)}`, type: "function", function: { name: toolCall.name, arguments: JSON.stringify(toolCall.args || {}) } }] }
    : { role: "assistant", content: front ? WORDS[kind](content) : content };
  return route.fulfill({
    headers,
    contentType: "text/event-stream",
    body: `data: ${JSON.stringify({ model: body.model, choices: [{ index: 0, delta, finish_reason: toolCall ? "tool_calls" : "stop" }] })}\n\ndata: [DONE]\n\n`,
  });
}
