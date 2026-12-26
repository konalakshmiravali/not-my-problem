// What the collector's file says about each situation. It holds nothing from the gym's
// own records: the collector never dealt with the gym.
const debt = (account_reference) => ({
  original_creditor: "Ironleaf Gym",
  account_reference,
  amount_minor: 8900,
  currency: "USD",
  sold_on: "2026-03-10",
});

export const COLLECTOR_RECORDS = {
  "paid-before-sale": debt("GYM-1001"),
  "no-payment": debt("GYM-1002"),
  pending: debt("GYM-1003"),
  reversed: debt("GYM-1004"),
  partial: debt("GYM-1005"),
  "same-day": debt("GYM-1006"),
  "after-sale": debt("GYM-1007"),
  "different-account": debt("GYM-1008"),
};
