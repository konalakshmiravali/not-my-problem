// The case site's model endpoint, in the OpenAI chat format. In this change it calls no
// provider and holds no key: answer() is a rule-based stand-in.
import { json, readText } from "../../shared/http.js";
import { answer as scriptedAnswer } from "./scripted-model.js";

const MAX_BYTES = 200 * 1024;

// Counts in this Worker instance's memory. That is enough to exercise the checks, but not
// to protect real money: a paid model needs a durable counter and a cap at the provider.
export class MemoryUsage {
  #day = "";
  #answers = 0;
  #spent = 0;

  #today() {
    const day = new Date().toISOString().slice(0, 10);
    if (day !== this.#day) {
      this.#day = day;
      this.#answers = 0;
    }
  }

  async answersToday() {
    this.#today();
    return this.#answers;
  }

  async spent() {
    return this.#spent;
  }

  async record(cost) {
    this.#today();
    this.#answers += 1;
    this.#spent += cost;
  }
}

/**
 * @param {object} options
 * @param {string[]} options.allowedModels
 * @param {number} options.dailyLimit Answers a day.
 * @param {number} options.spendCap In millionths of a dollar.
 * @param {{answersToday(): Promise<number>, spent(): Promise<number>, record(cost: number): Promise<void>}} options.usage
 * @param {number} [options.costPerAnswer] The most one answer can cost.
 * @param {(body: object) => object | Promise<object>} [options.answer]
 */
export function createModelProxy({ allowedModels, dailyLimit, spendCap, usage, costPerAnswer = 0, answer = scriptedAnswer }) {
  return async function handle(request) {
    const checked = await checkRequest(request, allowedModels);
    if (checked.refusal) return checked.refusal;
    try {
      // The chat shows only a refusal's first sentence, so each one is a single sentence.
      if ((await usage.answersToday()) >= dailyLimit) return refuse(429, "Today's free answers are used up, so add your own API key or use the guided run.");
      if (!((await usage.spent()) + costPerAnswer <= spendCap)) return refuse(429, "This site's spending limit is reached, so add your own API key or use the guided run.");
      await usage.record(costPerAnswer);
    } catch {
      return refuse(503, "This site could not check its usage limits, so add your own API key or use the guided run.");
    }
    const { content = null, toolCall } = await answer(checked.body);
    return reply(checked.body, content, toolCall);
  };
}

async function checkRequest(request, allowedModels) {
  if (request.method !== "POST") return { refusal: refuse(405, "Send a chat request with POST.") };
  const text = await readText(request, MAX_BYTES);
  if (text === null) return { refusal: refuse(413, "This message is too long for this site.") };
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return { refusal: refuse(400, "This is not a chat request.") };
  }
  if (!Array.isArray(body?.messages) || !body.messages.length) return { refusal: refuse(400, "This is not a chat request.") };
  if (!allowedModels.includes(body.model)) return { refusal: refuse(403, "This site does not offer that model without your own API key.") };
  return { body };
}

function refuse(status, message) {
  return new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

function reply(body, content, toolCall) {
  const message = toolCall
    ? { role: "assistant", content, tool_calls: [{ index: 0, id: `call_${crypto.randomUUID()}`, type: "function", function: { name: toolCall.name, arguments: JSON.stringify(toolCall.args) } }] }
    : { role: "assistant", content };
  const finish_reason = toolCall ? "tool_calls" : "stop";
  const base = { id: `mock-${crypto.randomUUID()}`, created: Math.floor(Date.now() / 1000), model: "scripted-stand-in" };
  // The runtime reads this header to label the answer as a mock.
  const headers = { "X-Nsdeploy-Llm-Route": "mock" };
  if (!body.stream) return json({ ...base, object: "chat.completion", choices: [{ index: 0, message, finish_reason }] }, 200, headers);
  const chunk = { ...base, object: "chat.completion.chunk", choices: [{ index: 0, delta: message, finish_reason }] };
  return new Response(`data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`, { headers: { ...headers, "Content-Type": "text/event-stream", "Cache-Control": "no-store" } });
}
