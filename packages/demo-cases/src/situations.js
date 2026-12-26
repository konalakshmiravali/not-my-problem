// The situations a visitor can choose. This file is public: it holds only what the
// customer would know herself.
export const SITUATIONS = [
  { id: "paid-before-sale", label: "Paid before the sale", membership: "M-2001" },
  { id: "no-payment", label: "Zero balance, no payment", membership: "M-2002" },
  { id: "pending", label: "Payment still pending", membership: "M-2003" },
  { id: "reversed", label: "Payment reversed", membership: "M-2004" },
  { id: "partial", label: "Partial payment", membership: "M-2005" },
  { id: "same-day", label: "Paid on the day of the sale", membership: "M-2006" },
  { id: "after-sale", label: "Paid after the sale", membership: "M-2007" },
  { id: "different-account", label: "Paid under a different account", membership: "M-2008" },
];

export const DEFAULT_SITUATION = SITUATIONS[0].id;
