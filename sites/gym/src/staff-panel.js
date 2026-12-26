import { GYM_RECORDS } from "@not-my-problem/demo-cases/gym-records.js";

// The only place that shows another account's number. The records are fixed data from
// this repository, so nothing here needs escaping.
export function staffPanel() {
  const rows = Object.entries(GYM_RECORDS).filter(([, record]) => record.staffOnly).map(([membership, { account, staffOnly }]) => `
      <section class="card">
        <h2>Membership ${membership}</h2>
        <dl class="facts">
          <dt>Account sold</dt><dd>${account.reference}, sold on ${account.sold_on}</dd>
          <dt>Payment found under</dt><dd>${staffOnly.otherAccount}</dd>
          <dt>Payment</dt><dd>${(staffOnly.amount_minor / 100).toFixed(2)} ${staffOnly.currency}, cleared on ${staffOnly.cleared_on}</dd>
        </dl>
        <p><strong>Do accounts ${account.reference} and ${staffOnly.otherAccount} belong to the same member?</strong></p>
      </section>`).join("");
  const page = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>Ironleaf Gym staff (demo)</title>
    <link rel="stylesheet" href="/base.css">
    <link rel="stylesheet" href="/theme.css">
  </head>
  <body>
    <header>Ironleaf Gym staff</header>
    <main>
      <h1>Payments to check</h1>
      <p class="demo-note"><strong>Demo.</strong> This staff view shows made-up data. A real gym would put it behind a staff login.</p>${rows}
    </main>
  </body>
</html>`;
  return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
