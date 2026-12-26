// The gym's made-up records. Only the gym's server may import this file: one record
// holds an account number that only gym staff may see.
export const DEMO_CODE = "246810";

const full = { amount_minor: 8900, currency: "USD" };
const account = (reference) => ({ reference, balance_minor: 0, currency: "USD", sold_on: "2026-03-10" });

export const GYM_RECORDS = {
  "M-2001": { account: account("GYM-1001"), payment: { finding: "cleared", ...full, cleared_on: "2026-03-03" } },
  "M-2002": { account: account("GYM-1002"), payment: { finding: "not_found" } },
  "M-2003": { account: account("GYM-1003"), payment: { finding: "pending", ...full } },
  "M-2004": { account: account("GYM-1004"), payment: { finding: "reversed", ...full, cleared_on: "2026-03-03" } },
  "M-2005": { account: account("GYM-1005"), payment: { finding: "cleared", ...full, amount_minor: 4000, cleared_on: "2026-03-03" } },
  "M-2006": { account: account("GYM-1006"), payment: { finding: "cleared", ...full, cleared_on: "2026-03-10" } },
  "M-2007": { account: account("GYM-1007"), payment: { finding: "cleared", ...full, cleared_on: "2026-03-14" } },
  "M-2008": {
    account: account("GYM-1008"),
    payment: { finding: "held_for_account_review" },
    staffOnly: { otherAccount: "GYM-1018", ...full, cleared_on: "2026-03-03" },
  },
};
