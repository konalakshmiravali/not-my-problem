# Payment statement

A signed statement that lets one company say what its records show about a payment, and lets another company check it without asking the first.

It was made for a debt that was paid and then sold. Nothing in it is specific to one industry: the fixtures cover a gym and a closed energy account, and both use the same code.

It isn't on npm. Copy this folder into your project and install its one dependency, `@cfworker/json-schema`. It runs in Node 22 and in Cloudflare Workers, and the [Apache License 2.0](../../LICENSE) applies.

## Check a statement

```js
import { verifyStatement } from "@not-my-problem/payment-statement";
import fixtures from "@not-my-problem/payment-statement/fixtures.json" with { type: "json" };
import trustedIssuers from "@not-my-problem/payment-statement/trusted-issuers.json" with { type: "json" };

const { token, check } = fixtures[0];
const result = await verifyStatement(token, {
  trustedIssuers,
  caseNumber: check.case_number,
  collector: check.collector,
  now: new Date(check.now),
});

console.log(result.ok, result.statement.payment.finding, result.statement.payment.cleared_on);
```

This prints `true cleared 2026-03-03`.

A refused statement gives `{ ok: false, reason, detail }`. The reasons are `MALFORMED`, `WRONG_ALGORITHM`, `UNTRUSTED_KEY`, `BAD_SIGNATURE`, `EXPIRED`, `WRONG_CASE` and `WRONG_COLLECTOR`.

## Issue a statement

`signStatement(statement, { keyName, privateKey })` from `@not-my-problem/payment-statement/sign` takes a statement that fits `schema/payment-statement.schema.json` and a P-256 private key as a JWK. It refuses one that does not fit.

## What to know before you use it

- **It proves who said it, not that it is true.** You decide which issuers and keys to trust.
- **It reports facts, not a verdict.** Your own rules decide what a payment on a given date means.
- **A zero balance is not a payment.** Selling an account also clears its balance, so the payment finding is separate.
- **Each statement is for one case and one collector.** Keep the statement IDs you have accepted if a repeat matters to you.
- **Dates are the issuer's calendar dates.** Two events on the same date have no known order.

## Format

A compact JWS (RFC 7515) signed with ES256. The signed header holds the key's name as `kid`.

## Fixtures

`fixtures/fixtures.json` lists tokens with the result to expect, and `fixtures/trusted-issuers.json` holds the public keys. Each fixture carries its own "current time", so they never go out of date. `npm run fixtures` makes a new set with new keys. The private keys are never saved.
