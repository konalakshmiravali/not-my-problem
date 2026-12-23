import { json, readJson } from "../../shared/http.js";
import { MemoryUsage, createModelProxy } from "./model-proxy.js";

const usage = new MemoryUsage();

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const route = `${request.method} ${pathname}`;
    if (route === "POST /api/cases") return openCase(request, env);
    if (route === "GET /api/requirements") return json({ requirements: await env.COLLECTOR.requirements() });
    const caseNumber = request.method === "GET" && pathname.match(/^\/api\/cases\/([^/]+)$/)?.[1];
    if (caseNumber) {
      // Passed through as the collector returns it.
      const record = await env.COLLECTOR.readCase(caseNumber);
      return record ? json(record) : json({ error: "case not found" }, 404);
    }
    if (pathname === "/api/llm/v1/chat/completions") {
      return createModelProxy({ allowedModels: env.ALLOWED_MODELS, dailyLimit: env.MODEL_DAILY_LIMIT, spendCap: env.MODEL_SPEND_CAP, usage })(request);
    }
    if (pathname.startsWith("/api/")) return json({ error: "Not found." }, 404);
    return env.ASSETS.fetch(request);
  },
};

async function openCase(request, env) {
  const address = request.headers.get("CF-Connecting-IP") || "unknown";
  const { success } = await env.NEW_CASE_LIMIT.limit({ key: address });
  if (!success) return json({ error: "Too many new cases from your network. Wait a minute and try again." }, 429);
  const body = await readJson(request, 1024);
  const record = body && await env.COLLECTOR.openCase(body.situation);
  return record ? json(record, 201) : json({ error: "Unknown situation." }, 400);
}
