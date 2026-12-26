// Calls to this site's own server, which passes them to the collector.
import { DEFAULT_SITUATION, SITUATIONS } from "./situations.js";

const STORAGE_KEY = "nmp-case";
const LIMIT_MS = 10_000;
const request = (url, options) => fetch(url, { cache: "no-store", signal: AbortSignal.timeout(LIMIT_MS), ...options });

// The tab's case number and situation, or null.
export function savedCase() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    return saved && SITUATIONS.some((one) => one.id === saved.situation) && typeof saved.caseNumber === "string" ? saved : null;
  } catch {
    return null;
  }
}

export async function openCase(situation = DEFAULT_SITUATION) {
  const response = await request("/api/cases", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ situation }) });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error);
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ caseNumber: body.case_number, situation }));
  return body;
}

// The collector's record now, or null when it has no such case.
export async function readCase(caseNumber) {
  const response = await request(`/api/cases/${encodeURIComponent(caseNumber)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The status read answered ${response.status}.`);
  return response.json();
}

export async function readRequirements() {
  const response = await request("/api/requirements");
  if (!response.ok) throw new Error(`The requirements read answered ${response.status}.`);
  return (await response.json()).requirements;
}
