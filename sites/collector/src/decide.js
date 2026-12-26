// The collector's rules. Code decides; no model output is an input.

// "question" is what to ask when an unsigned answer leaves that fact open. It changes no
// decision.
export const REQUIREMENTS = [
  { id: "signed_statement", text: "A payment statement signed by the original company, for this case and this collector, that has not expired." },
  { id: "account_match", text: "The payment is recorded under the same account number as this case.", question: "Is the payment recorded under the same account number?" },
  { id: "payment_record", text: "A record of the payment itself. A zero balance is not enough, because selling the account also clears it." },
  { id: "payment_cleared", text: "The payment has cleared, with the date it cleared.", question: "When did the payment clear?" },
  { id: "payment_not_reversed", text: "The payment was not reversed.", question: "Is there a payment that was not reversed?" },
  { id: "full_amount", text: "The payment covers the full amount, in the same currency.", question: "Did the payment cover the full amount?" },
  { id: "sale_date_match", text: "The original company and this collector have the same sale date." },
  { id: "cleared_before_sale", text: "The payment cleared before the day the account was sold." },
];

export const STATUS = { UNPAID: "UNPAID", STAFF_REVIEW: "STAFF_REVIEW", CLOSED: "CLOSED" };

const result = (code, requirement, message, status = STATUS.UNPAID) => ({ code, requirement, message, status });

const PAID = result("PAID_BEFORE_SALE", null, "The full payment cleared before the account was sold. The account is closed.", STATUS.CLOSED);

// The first rule that matches decides.
const RULES = [
  [({ payment }) => payment.finding === "held_for_account_review",
    result("PAYMENT_UNDER_REVIEW", "account_match", "Not closed. The original company's staff must check this payment.")],
  [({ account }, debt) => account.reference !== debt.account_reference,
    result("ACCOUNT_MISMATCH", "account_match", "Not closed. The statement is about a different account.")],
  [({ payment }) => payment.finding === "not_found",
    result("NO_PAYMENT_RECORD", "payment_record", "Not closed. Cannot tell paid from sold: there is no record of a payment.")],
  [({ payment }) => payment.finding === "pending",
    result("PAYMENT_PENDING", "payment_cleared", "Not closed. The payment has not cleared.")],
  [({ payment }) => payment.finding === "reversed",
    result("PAYMENT_REVERSED", "payment_not_reversed", "Not closed. The payment was reversed.")],
  [({ payment }, debt) => payment.currency !== debt.currency || payment.amount_minor < debt.amount_minor,
    result("AMOUNT_NOT_COVERED", "full_amount", "Not closed. The statement does not show the full balance as paid.")],
  [({ account }, debt) => account.sold_on !== debt.sold_on,
    result("SALE_DATE_MISMATCH", "sale_date_match", "Not closed. The sale dates disagree, so staff must review it.", STATUS.STAFF_REVIEW)],
  // Dates are YYYY-MM-DD, so comparing the text compares the dates.
  [({ payment }, debt) => payment.cleared_on > debt.sold_on,
    result("CLEARED_AFTER_SALE", "cleared_before_sale", "Not closed. The payment cleared after the account was sold.")],
  [({ payment }, debt) => payment.cleared_on === debt.sold_on,
    result("CLEARED_ON_SALE_DATE", "cleared_before_sale", "Not closed. The payment cleared on the day of the sale, so staff must review it.", STATUS.STAFF_REVIEW)],
  [({ payment }, debt) => payment.finding === "cleared" && payment.cleared_on < debt.sold_on, PAID],
];

// statement must already be verified. debt is the collector's own record.
export function decide(statement, debt) {
  for (const [matches, outcome] of RULES) {
    if (matches(statement, debt)) return { ...outcome };
  }
  throw new Error("No rule covers this statement.");
}
