# Proposal

## Why

Nothing is built yet, and 27 December is the go/no-go checkpoint. This change builds only what that decision needs: one paid debt closed across three real websites, using proof the collector can check, with the agent rejecting "Balance: zero." along the way.

Source: the author's concept notes.

## What Changes

- **Payment statement kit.** One signed statement format with a JSON schema, a verifier, and valid and invalid fixtures. A closed energy account passes through the same code as the gym case.
- **Three bare sites on Cloudflare.** Customer case site, gym and collector, wired to the agentic-web runtime. The case site has a separate agent for each company.
- **One case per visitor.** Each visitor gets a random case number and a reset that starts a new one.
- **Four step buttons**, each sending one message that calls at most one company:
  1. Ask the gym. The reply is unsigned, defaults to "Balance: zero." and can be edited. The agent compares it with the collector's published requirements and asks when the payment cleared.
  2. Prove the account is hers in the gym's window, with a prefilled made-up code. The gym issues, or reissues, a signed statement tied to this dispute.
  3. Send the signed statement to the collector as private data the model never sees. Sending it twice returns the first result.
  4. Read the collector's record again. Only this read can change the status shown, from Unpaid to Closed.
- **Collector decision table in code**, covering closure, each refusal, and staff review. One plain gym staff panel shows the other account number.
- **Model fallback order.** A mocked site proxy with daily-limit and hard-cap hooks, then the visitor's own API key, then a labelled guided run. No paid API is called and no money is spent.

### Deferred to later changes

- Visual polish, the 18-of-20 varied-reply evaluation, and video assets.
- A paid model behind the proxy. It needs an approved cost estimate first.
- The "unconfirmed" label from the brief's "gym does not answer" row. Here the account simply stays Unpaid and the page says the step failed.
- Chats on the gym and collector pages, unless the contest rules require all three sites to pass the official check.

### Not building

Bank record uploads, a gym database, a full staff dashboard, or a fourth site for the first buyer.

## Capabilities

### New Capabilities

- `payment-statement`: the signed statement format, its verification rules, and the published fixtures.
- `gym-statement-issuing`: the gym's unsigned reply, ownership check, statement issue and reissue, and the staff panel.
- `collector-case-decision`: the collector's cases, published requirements, decision table, repeat submissions and status reads.
- `customer-case-journey`: the case site's step buttons, separate company agents, private data handling, status display and reset.
- `assistant-model-access`: which model answers, in what order, with what limits, and how each mode is labelled.

### Modified Capabilities

None. This is the first change.

## Impact

- **New code:** one shared package and three Cloudflare Workers. The repository has no application code today.
- **Dependencies:** an unmodified, pinned copy of the agentic-web runtime (Apache 2.0), a Workers-compatible JSON Schema validator, and Wrangler for development.
- **Accounts:** the author deploys from their own computer with their Cloudflare account. The design targets the free plan.
- **Secrets:** one gym signing key, stored as a Worker secret.
- **Go/no-go evidence:** three consecutive round trips on real hosting, one deliberately slow customer, and a passing official check on the case site.
