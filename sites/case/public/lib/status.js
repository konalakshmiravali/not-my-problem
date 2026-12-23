// Turns the collector's status code into what the page shows. Nothing else draws it.
const LABELS = { UNPAID: "Unpaid", STAFF_REVIEW: "Staff review", CLOSED: "Closed" };

export function describeStatus(code) {
  return typeof code === "string" && Object.hasOwn(LABELS, code)
    ? { label: LABELS[code], confirmed: true }
    : { label: "Status could not be confirmed", confirmed: false };
}
