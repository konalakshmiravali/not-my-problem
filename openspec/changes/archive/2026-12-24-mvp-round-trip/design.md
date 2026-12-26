# Design

## Context

See `proposal.md` for why, and `specs/` for the required behaviour. There is no application code yet.

The runtime is `cognizant-ai-labs/agentic-web`, commit `1dea725`. These facts shape the design. Paths are inside `skills/agentify-website/` unless they start with `conformance/`.

| Fact | How it was checked | Effect |
| --- | --- | --- |
| Private fields can go from the case site to a partner and back without entering a model request | Ran a small script against the real `runtime/engine.js` with a stand-in for the bridge. `references/linking.md` says otherwise | The signed statement itself can be sent |
| More than 90 seconds in a partner's window fails the message and loses the returned statement | Same script, with a 95-second delay | Prefill the code; support reissue |
| The clock does pause for consent cards | Read in `runtime/engine.js`, `askVisitor` | Only the window needs to be quick |
| Agents inside one site share all private fields. Filtering happens only when an agent calls a partner | Read in `runtime/runner.js`, `dispatchToolCall` | Each company needs its own agent with its own list of fields |
| A partner action that changes something must run in the partner's own window | Read in `runtime/action-transport.js`, `serveActionBridge` | Sending to the collector opens a second window |
| Text sent during a running message is added to that message | Read in `runtime/ui.js`, `send` | Disable step buttons while a message runs |
| The runtime needs the template's page section and stylesheet. Without them the agents panel covers Send, and the official check cannot use the page | Ran both ways | "Bare" still includes the template layout |
| In mock mode the chat shows only the first sentence of a router's refusal | Forced a 429 in the browser | Write limit messages as one sentence |
| The official check will not run as root, and connects directly instead of through a proxy | Ran it here, and read `conformance/guard_proxy.mjs` | The hosted check must run on the author's computer |
| If the site's own router answers 402, 408, 429 or 5xx, the official check treats that as no answer | Read in `conformance/how_it_works.md`, "The real request" | The mock must answer normally, not refuse by default |

A throwaway version of the whole path was then built on three local Workers and driven in Chromium. These worked: all four steps, both company windows, private fields, a repeat submission, the 90-second loss and reissue, the guided run with no model request, separate cases in two tabs, and a visitor key that never reached the proxy. The official check passed on the local case site with `--scripted-only`.

Not yet tested: anything on hosted Cloudflare, and any real model.

## Goals / Non-Goals

**Goals:**

- Find hosting or runtime blockers on the first day, before building the features.
- Keep every company decision in small pure functions that run in tests without a browser.
- Leave the runtime copy unmodified.

**Non-Goals:**

- Real identity checking. The code is made up and shown on screen, so it demonstrates the flow and is not a security control.
- General key discovery between companies.
- Chats on the gym and collector pages. They publish a manifest, a network and a bridge, plus one plain page each.

## Decisions

### 1. Layout: one shared package and three Workers

```text
packages/payment-statement/   schema, verifier, signer, fixtures
packages/demo-cases/          made-up situations, split into gym and collector records
sites/case/                   customer case site
sites/gym/
sites/collector/
sites/shared/                 window, styles and small server helpers
scripts/                      build, dev, deploy, official check, go/no-go
tests/                        unit, Workers and browser tests
vendor/agentic-web/           pinned runtime, build script, licence
```

Each site is a Cloudflare Worker with static assets, written as plain ES modules. The runtime is copied into each site's assets by a script, and a test compares the copy with the pinned source.

Tools: Node 22, Wrangler 4, Vitest 5 with `@cloudflare/vitest-plugin` (the current name of the Workers test plugin), `@cfworker/json-schema`, and `playwright-core` using an installed Chrome.

Each site's origin appears in partner URLs, `allowed_peers`, `link_labels` and `callerOrigins`, and the network file format has no variables. So `npm run build` writes these files from templates, using three origins from one settings file: local ports by default, or `https://nmp-<site>.<subdomain>.workers.dev` for a deploy.

Gym records are imported only by the gym's server code, so the other account number never lands in a public file.

*Alternative:* one Worker with three paths. Rejected because one origin would skip consent cards and company isolation, which are the point of the demo.

### 2. Statement: a compact JWS signed with ES256

The payload follows a JSON Schema (2020-12). The key name is the `kid` in the signed header.

```json
{
  "version": 1,
  "issuer": "gym.example",
  "statement_id": "<uuid>",
  "issued_at": "2026-12-26T10:00:00Z",
  "expires_at": "2026-12-27T10:00:00Z",
  "dispute": { "case_number": "C-…", "collector": "collector.example" },
  "account": { "reference": "GYM-1042", "balance_minor": 0, "currency": "USD", "sold_on": "2026-03-10" },
  "payment": { "finding": "cleared", "amount_minor": 8900, "currency": "USD", "cleared_on": "2026-03-03" }
}
```

- JWS signs exact bytes, so there is no need to define a canonical JSON form. ES256 works in Web Crypto on Workers, Node and all current browsers.
- The verifier fixes the algorithm to ES256 and looks keys up by issuer and key name together.
- Schema checks use an interpreting validator, because Workers forbid the runtime code generation that Ajv relies on. The schema stays the only definition of the format.
- The caller supplies the current time, so fixtures never go stale.
- The fixture generator makes new keys on each run and discards the private halves. Only tokens and public keys are committed.
- Dates are the issuer's calendar dates. This is why a same-day sale goes to staff: the order of events is unknown.

*Alternative:* JSON with a separate signature field. Rejected because every adopter would have to reproduce the same canonical form.

### 3. The collector pins the gym's public key

The collector's configuration maps each trusted issuer to its public keys. The gym also publishes its key at a well-known address for others.

*Alternative:* fetch the key from the original creditor's website during a check. More realistic, since this collector never dealt with the gym, but it adds a network failure to the critical path. It can be added later without changing the format.

`npm run keys` creates the key pair once, in a git-ignored file. The build puts the public half in the collector's configuration, and the deploy script stores the private half as the gym's Worker secret. Local, test and hosted keys are separate. Each local run also gets its own Wrangler registry folder. Without that, two runs on one computer can bind one's case site to the other's collector, which happened during the build.

### 4. One Durable Object per case at the collector

It stores the debt, the status, and the first result for each statement ID. Requests to one object are handled in order, so simultaneous duplicate submissions produce one decision, and a read after closure is always current. The check and write happen in one storage transaction. Cases delete themselves after seven days.

*Alternatives:* KV can serve stale reads, which breaks the fresh status read. D1 works but needs explicit transactions for the same result.

The gym stores nothing. It looks up fixed records by membership number and signs what it finds.

### 5. Decision table as one ordered function

`decide(statement, caseRecord)` returns `{ status, result, requirement }`. Order and outcomes are in `specs/collector-case-decision/spec.md`. Published requirements and refusal codes come from the same list, so they cannot drift apart.

| Result | Status |
| --- | --- |
| `PAID_BEFORE_SALE` | `CLOSED` |
| `CLEARED_ON_SALE_DATE`, `SALE_DATE_MISMATCH` | `STAFF_REVIEW` |
| Every other result | `UNPAID` |

Results and the requirement each one names:

| Result | Requirement |
| --- | --- |
| Any verification failure | `signed_statement` |
| `PAYMENT_UNDER_REVIEW`, `ACCOUNT_MISMATCH` | `account_match` |
| `NO_PAYMENT_RECORD` | `payment_record` |
| `PAYMENT_PENDING` | `payment_cleared` |
| `PAYMENT_REVERSED` | `payment_not_reversed` |
| `AMOUNT_NOT_COVERED` | `full_amount` |
| `SALE_DATE_MISMATCH` | `sale_date_match` |
| `CLEARED_AFTER_SALE`, `CLEARED_ON_SALE_DATE` | `cleared_before_sale` |

### 5a. Made-up situations

Every collector case is for 89.00 USD, sold on 2026-03-10. Every gym account shows a zero balance. The picker offers these eight, with the first as default:

| Situation | Account | Membership | What the gym's record shows |
| --- | --- | --- | --- |
| Paid before the sale | GYM-1001 | M-2001 | 89.00 cleared 2026-03-03 |
| Zero balance, no payment | GYM-1002 | M-2002 | No payment |
| Pending | GYM-1003 | M-2003 | 89.00 pending |
| Reversed | GYM-1004 | M-2004 | 89.00 cleared 2026-03-03, then reversed |
| Partial | GYM-1005 | M-2005 | 40.00 cleared 2026-03-03 |
| Paid on the sale date | GYM-1006 | M-2006 | 89.00 cleared 2026-03-10 |
| Paid after the sale | GYM-1007 | M-2007 | 89.00 cleared 2026-03-14 |
| Different account | GYM-1008 | M-2008 | 89.00 cleared 2026-03-03 under GYM-1018 |

The rows for a mismatched account and mismatched sale dates come from signed fixtures only, because an honest gym would not produce them. Names are fictional: the gym is "Ironleaf Gym", the collector is "Halden Recovery", and the energy company is "Brightmoor Energy". The made-up code is 246810 for every member.

### 6. Private fields and agents

The case site has a front agent and two company agents. Only the company agents list a partner.

| Field | Written by | Sent to gym | Sent to collector |
| --- | --- | --- | --- |
| `case_ref` (case number, collector) | Case site code | Yes | Yes |
| `membership_ref` | Case site code | Yes | No |
| `demo_gym_reply` | Case site code | Yes | No |
| `payment_statement` | Gym's window | No | Yes |

Case site code sets its fields on the engine before each message, because "New chat" clears them. `payment_statement` is kept between messages by the front agent's upstream rule, and the runtime shows it to the visitor in a "Private to you" note.

The one-time code is not a private field. It exists only in the gym's window and in the gym's server check.

### 7. What each step does

| Step | Company call | Where code acts |
| --- | --- | --- |
| 1. Ask the gym | Gym bridge read `front_desk_reply` | A local action supplies the collector's published requirements for the comparison |
| 2. Get the statement | Gym bridge action `issue_statement`, in the gym's window | The gym's server checks the code and signs |
| 3. Send it | Collector bridge action `submit_statement`, in the collector's window, marked irreversible | The collector's server verifies and decides |
| 4. Check the status | None through the chat | The button reads the status and draws it first, then sends a message. The agent explains using the local action `read_case` |

Step 4 does not wait for a model, so a slow or wrong model cannot hide or alter the status.

A button fills the runtime's own message box and presses its Send button. This uses the visitor's path and needs no runtime change.

The buttons send these exact messages, which the mock also uses to recognise a step:

1. "Ask the gym about my account. What does it say?"
2. "When did my payment clear? Please get a signed statement from the gym."
3. "Send my signed statement to the collector."
4. "What does the collector's record say now?"

All buttons are disabled on press and enabled again when the runtime's Send button leaves its busy state. They sit with the status in a bar that stays in view, and a press scrolls to the chat, because the runtime asks for permission there. After step 2, code checks whether a new statement arrived and, if not, says so. For steps 1 and 3 it checks the company answer it kept (7a). Step 3 checks for a held statement before sending any message. The page also reads the status once on load, so a reload shows the true status.

### 7a. Exact company answers bypass the agents

A company's answer passes through its own agent, the case site's desk for that company and the case agent. In a hosted run on 24 December, a real model at the desk changed 3 March to 4 March. Better instructions make that rarer but cannot rule it out.

Code on the case page therefore keeps each company action's result as it arrives, before any agent reads it. The page shows the exact words under the step buttons. The desk reports only that the company answered, and the case agent reads the exact answer with the local action `read_company_answer`. The kept answer is cleared before each message, so an old one is never reused. It never holds the signed statement, which travels as a private field.

The case agent can still misquote in its own reply. The page's copy stays right when it does.

### 8. The case site's server relays case creation, requirements and status

The browser calls its own origin, and the case Worker calls the collector through a service binding with no caching. The status code passes through unchanged. The submission does not use this route: it goes from the collector's own window to the collector's server.

*Alternative:* call the collector straight from the page. Easier to see in developer tools, but it contacts a partner on page load, before the visitor agrees, which the official check warns about.

### 9. Model access

For this change the manifest sets `mock: true`, with `base_url` at the case site's proxy and `byok_router` at hosted Otari. The runtime then:

- shows its own "MOCK LLM" badge;
- needs no key;
- switches to the visitor's provider when a key is saved.

The proxy accepts the OpenAI chat format and runs `checkRequest`, `checkDailyLimit`, `checkSpendCap`, then `answer`. Any refusal or error stops there. In this change the two limit checks use a replaceable in-memory counter, which is enough to test the hooks but not to protect real money. The paid change must replace it with a durable counter and also set a cap at the provider.

The gym's result gives the model the payment finding, amount and date, so the agent can answer "when did it clear?". The signed statement itself stays private.

`answer` is a rule-based stand-in: it calls the tool each agent needs, then writes fixed text. It also drives the end-to-end tests.

Starting limits: 200 KB per request, only the model named in the network files, 5,000 answers a day, and a spending cap of 0 with each mock answer costing 0. One full run uses about 21 answers, because every agent in the chain makes its own model calls. The paid change must set a new daily limit with that in mind.

*Alternative:* mark the proxy `publisher_funded` now. Rejected because the page would say the site pays for a real model when a script is answering.

The guided run calls the same partner bridges directly, using the runtime's bridge client, with prewritten text in place of the agent. Pressing a guided button that names the company is the visitor's agreement to contact it.

### 10. Reset reloads the page

Reset creates a new case, stores its number for the tab, and reloads. This clears the chat, private fields and cached partner sessions without tracking each one.

## Risks / Trade-offs

- **Something works locally but not on hosted Cloudflare** → Local tests use Cloudflare's own Workers engine, so the likely gaps are headers, the service binding and account limits. The author can run `npm run deploy` any time after group 1 to find out early. Building does not wait for it.
- **Passing with the mock proves the plumbing, not the agent's reasoning** → Report the two separately. A real-model check needs someone's own key and is listed as its own task.
- **Two pop-up windows in a short demo** → The runtime requires them. Both need one click when prefilled.
- **After a slow window, too little time remains for the last model calls** → Keep replies short, and time the real run. The statement needs the model calls after the window to finish.
- **The staff panel is public** → It holds only made-up data, is labelled as a demo staff view, and is not linked from the case site. A real gym would put it behind a login.
- **An edited gym reply could try to instruct the agent** → It is treated as data, limited to 280 characters, and cannot affect a company's decision or the status display.
- **Anyone can create cases** → Ten new cases a minute per address, using Cloudflare's rate limit binding on the case site, and automatic deletion after seven days. The collector accepts new cases only through the case site's service binding.
- **Only the case site passes the official check** → The brief leaves open whether all three must. If they must, the gym and collector need chats, which is a new change.

## Migration Plan

First deployment, so there is nothing to migrate. The author runs one command, `npm run go-no-go -- --subdomain <name>`, on their own computer after `npx wrangler login`. It deploys the three sites, runs the hosted round trips and the official check, and writes a report. No Cloudflare credential is stored in the repository or the cloud session.

It deploys the collector, then the gym, then the case site, because each later site refers to the earlier ones. To roll back, redeploy the previous Worker version. Cases are disposable.

## Open Questions

- Which model to pay for, and its spending cap. Needs an approved estimate and does not affect this change.
- Whether the contest requires all three sites to pass the official check. The rules page could not be opened from here.
