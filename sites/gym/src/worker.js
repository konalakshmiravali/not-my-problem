import { GYM } from "@not-my-problem/demo-cases/companies.js";
import { json, readJson } from "../../shared/http.js";
import { issueStatement } from "./issue.js";
import { staffPanel } from "./staff-panel.js";

const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const route = `${request.method} ${pathname}`;
    if (route === "POST /api/statements") return issue(request, env);
    if (route === "GET /staff") return staffPanel();
    if (route === "GET /.well-known/payment-statement-keys.json") {
      return json({ issuer: GYM.id, keys: { [env.GYM_KEY_NAME]: env.GYM_PUBLIC_KEY } }, 200, { "Access-Control-Allow-Origin": "*" });
    }
    if (pathname.startsWith("/api/")) return json({ error: "Not found." }, 404);
    return env.ASSETS.fetch(request);
  },
};

async function issue(request, env) {
  const body = await readJson(request, 4096);
  if (!body || !ID.test(body.case_number) || !ID.test(body.collector)) {
    return json({ error: "Send a membership number, code, case number and collector." }, 400);
  }
  const { ok, ...rest } = await issueStatement(body, { keyName: env.GYM_KEY_NAME, privateKey: JSON.parse(env.GYM_SIGNING_KEY) });
  return json(rest, ok ? 200 : 403);
}
