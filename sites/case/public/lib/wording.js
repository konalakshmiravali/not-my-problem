// Prewritten text for the guided run and for the server's rule-based stand-in. Neither
// uses a model.

export const DEFAULT_REPLY = "Balance: zero.";

export const STEP_MESSAGES = {
  1: "Ask the gym about my account. What does it say?",
  2: "When did my payment clear? Please get a signed statement from the gym.",
  3: "Send my signed statement to the collector.",
  4: "What does the collector's record say now?",
};

export function explainReply(reply) {
  if (reply !== DEFAULT_REPLY) return `The gym says: "${reply}" This wording is prewritten and cannot interpret an edited reply. To have a real model read it, add your own API key.`;
  return `The gym says: "${DEFAULT_REPLY}" Zero can mean paid, or it can mean the gym sold the account. The collector needs a record of the payment and the date it cleared, in a signed statement. So when did the payment clear?`;
}

export function explainStatement(message) {
  return `The gym's answer: ${message} The signed statement is held privately on this page. Next, I can send it to the collector.`;
}

export function explainDecision(words) {
  return `The collector's answer: ${words} The status changes only after the collector's record is read again.`;
}

export function explainStatus(status) {
  const text = {
    CLOSED: "The collector's record says Closed. A zero balance did not prove payment. The signed date did.",
    STAFF_REVIEW: "The collector's record says Staff review. The account is not closed, and a person must look at the dates.",
    UNPAID: "The collector's record says Unpaid. The account is not closed.",
  };
  return Object.hasOwn(text, status) ? text[status] : "The collector's record could not be read, so the status is not confirmed.";
}
