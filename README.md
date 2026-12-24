# Not My Problem

She paid her gym. The gym sold the debt anyway, and a collector wants the money. The gym's answer is "Balance: zero.", which does not say whether she paid.

This demo shows how three separate companies' websites can settle that. The customer's assistant asks the gym when the payment cleared, gets a signed statement, and hands it to the collector. The collector checks the signature and applies fixed rules. All companies, people and records are made up.

| Site | What it does |
| --- | --- |
| Case site | The customer's page. Its assistant uses a separate agent for each company |
| Gym (Ironleaf Gym) | Gives a plain reply, then signs a payment statement once the customer proves the account is theirs |
| Collector (Halden Recovery) | Publishes what it needs, checks the statement, and decides in code |

The assistant runs on [agentic-web](https://github.com/cognizant-ai-labs/agentic-web), copied unchanged into `vendor/`.

## Run it on your computer

You need Node 22.12 or later. The browser tests and the official check also need Google Chrome.

```bash
npm ci
```

```bash
npm run dev
```

Then open <http://127.0.0.1:8801> and press steps 1 to 4. The gym's staff panel is at <http://localhost:8802/staff>.

No real AI model runs by default. A labelled script answers instead. You can add your own API key in the page's AI model settings, or use the guided run, which has no AI.

## Test it

| Command | What it checks | Time |
| --- | --- | --- |
| `npm test` | Signatures, decisions, servers and limits, in Node and Cloudflare's Workers engine | Seconds |
| `npm run test:browser` | Full journeys in Chrome, including a 93-second wait | 2 minutes |
| `npm run check:local` | The challenge's official check, with scripted answers | 20 seconds |

If Chrome is in an unusual place, set `NMP_CHROME` to its path.

## Deploy it

You need a Cloudflare account. The design uses only features on the free plan.

```bash
npx wrangler login
```

```bash
npm run deploy -- --subdomain YOUR-SUBDOMAIN
```

Use the name from your own `YOUR-SUBDOMAIN.workers.dev` address. To deploy and test in one go, see [the go/no-go guide](docs/go-no-go.md).

## Find your way around

| Folder | Contents |
| --- | --- |
| `packages/payment-statement` | The reusable signed statement: schema, verifier, signer and fixtures |
| `packages/demo-cases` | The made-up situations and each company's records |
| `sites` | The three sites |
| `openspec/changes/archive/2026-12-24-mvp-round-trip` | Why and how it was designed |

The decision rules are in `sites/collector/src/decide.js`.

## What this demo does not prove

- The one-time code is made up and shown on screen. It shows the flow and protects nothing.
- A signature proves who made a statement, not that it is true.
- The usage limits count in memory. Do not connect a paid model until they use lasting storage.
