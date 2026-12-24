// The last company's answer, exactly as its own site returned it. Agents pass answers on
// in their own words and can change a date, so the page and the assistant read it here.
import { COLLECTOR, GYM } from "./companies.js";

const ACTIONS = {
  front_desk_reply: { step: 1, company: GYM.name, words: (result) => result.reply, note: "This reply is unsigned. Whatever it says, the collector still needs a signed statement from the gym." },
  issue_statement: { step: 2, company: GYM.name, words: (result) => result.message, note: "The gym signed this. Only the collector decides whether it is enough." },
  submit_statement: { step: 3, company: COLLECTOR.name, words: (result) => `${result.message} (${result.code})`, note: "The page changes the status only after it reads the collector's record again." },
};

let last = null;

export function clearAnswer() {
  last = null;
}

/**
 * Keeps a company's answer. Other actions, such as this site's own, are ignored.
 *
 * @param {string} action The action's name.
 * @param {object | undefined} result What the company returned, or nothing when it failed.
 * @returns {boolean} True when a company answered.
 */
export function recordAnswer(action, result) {
  if (!Object.hasOwn(ACTIONS, action)) return false;
  const { step, company, words, note } = ACTIONS[action];
  last = result?.ok
    ? { ok: true, step, company, exact_words: words(result), ...(result.payment ? { payment: result.payment } : {}), note }
    : { ok: false, step, company, reason: result?.reason || `${company} did not finish answering.` };
  return last.ok;
}

export function lastAnswer() {
  return last || { ok: false, reason: "No company has answered this message." };
}
