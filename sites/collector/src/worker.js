import { WorkerEntrypoint } from "cloudflare:workers";
import { COLLECTOR_RECORDS } from "@not-my-problem/demo-cases/collector-records.js";
import { json, readJson } from "../../shared/http.js";
import { REQUIREMENTS } from "./decide.js";

export { CaseRecord } from "./case-record.js";

const CASE_NUMBER = /^C(-[A-Z2-7]{5}){5}$/;

// 25 random characters from an alphabet of 32, so a case number cannot be guessed.
function newCaseNumber() {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const text = Array.from(crypto.getRandomValues(new Uint8Array(25)), (byte) => letters[byte % 32]).join("");
  return `C-${text.match(/.{5}/g).join("-")}`;
}

function findCase(env, caseNumber) {
  return CASE_NUMBER.test(caseNumber) ? env.CASES.getByName(caseNumber) : null;
}

// Reached only through the case site's service binding, never from the internet.
export class CaseDesk extends WorkerEntrypoint {
  async openCase(situation) {
    if (!Object.hasOwn(COLLECTOR_RECORDS, situation)) return null;
    const caseNumber = newCaseNumber();
    return this.env.CASES.getByName(caseNumber).open(caseNumber, situation);
  }

  async readCase(caseNumber) {
    return (await findCase(this.env, caseNumber)?.view()) ?? null;
  }

  requirements() {
    return REQUIREMENTS;
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/closing-requirements.json" && request.method === "GET") {
      return json({ requirements: REQUIREMENTS }, 200, { "Access-Control-Allow-Origin": "*" });
    }
    const submission = pathname.match(/^\/api\/cases\/([^/]+)\/submissions$/);
    if (submission && request.method === "POST") {
      const body = await readJson(request, 16_384);
      if (!body) return json({ error: "Send a JSON object with a statement." }, 400);
      const result = await findCase(env, submission[1])?.submit(body.statement);
      return result ? json(result) : json({ error: "case not found" }, 404);
    }
    if (pathname.startsWith("/api/")) return json({ error: "Not found." }, 404);
    return env.ASSETS.fetch(request);
  },
};
