# Not My Problem

Maya paid her last gym bill. The gym sold her account anyway, and a debt collector says she still owes $89. The gym says it's not their problem. The collector says it's not theirs either.

Three websites settle it here, using AI agents and one signed fact. **[Try it live](https://nmp-case.konalakshmiravali.workers.dev)**

The gym's first answer is "Balance: zero." That sounds like good news, but it isn't proof: a balance is also zero when the debt has been sold. So Maya's assistant asks when her payment cleared, gets a statement signed by the gym, and takes it to the collector. The collector's own server checks the signature and the dates, and closes the debt.

Every company, person and record here is made up.

## How it works

```mermaid
flowchart LR
    subgraph browser["Maya's browser"]
        assistant["Maya's assistant"]
        gymAgent["Gym's agent"]
        collectorAgent["Collector's agent"]
    end
    subgraph gym["Gym's website"]
        gymServer["Server checks its<br/>records and signs"]
    end
    subgraph collector["Collector's website"]
        collectorServer["Server checks the<br/>signature and decides"]
    end
    assistant -->|"1. When did it clear?"| gymAgent
    gymAgent -->|"2. Maya confirms"| gymServer
    gymServer -.->|"3. Signed statement"| assistant
    assistant -->|"4. Here is the proof"| collectorAgent
    collectorAgent -->|"5. Maya approves"| collectorServer
```

- **Each company publishes its own agent** on its own web address. The page loads those agents and runs them in the visitor's browser. No company has to connect to another in advance.
- **The proof can be checked.** The gym signs a statement for one case and one collector. The collector doesn't have to trust Maya, her assistant or any AI.
- **AI talks, code decides.** The assistant works out what to ask and explains the answers. Only the gym's server signs, and only the collector's server closes a debt.
- **The proof stays private.** It moves from the gym to the page to the collector. The AI model never sees it.
- **Maya stays in charge.** Nothing is asked or sent until she agrees.

For the full path through the code, see the [code walkthrough](docs/code-walkthrough.md).

| Site | What it does |
| --- | --- |
| [Case site](https://nmp-case.konalakshmiravali.workers.dev) | Maya's chat. Her assistant uses a separate agent for each company |
| [Ironleaf Gym](https://nmp-gym.konalakshmiravali.workers.dev) | Gives a plain reply, then signs a payment statement once Maya confirms the account is hers |
| [Halden Recovery](https://nmp-collector.konalakshmiravali.workers.dev) | Publishes what it needs, checks the statement, and decides |

The agents run on [agentic-web](https://github.com/cognizant-ai-labs/agentic-web), copied unchanged into `vendor/`.

## Use the signed statement in your own project

[`packages/payment-statement`](packages/payment-statement) works without the rest of this demo. It lets one company say what its records show about a payment, and lets another check it without contacting the first. It includes a schema, a signer, a verifier and test examples, and has one dependency. Nothing in it is specific to gyms: the examples also cover a closed energy account.

It isn't on npm. To use it, copy the folder into your project. Its [guide](packages/payment-statement/README.md) shows how to sign and check a statement.

## Try it

Open the [case site](https://nmp-case.konalakshmiravali.workers.dev) and press each suggested message. Allow pop-ups, because each company asks for Maya's approval in its own window.

- **Without a key,** a script answers instead of an AI model, and the page says so. The signatures, decisions and case status are still real.
- **With a real model,** press **Add my API key**. The model tested here is `openai/gpt-oss-120b` on Groq, at `https://api.groq.com/openai/v1`. Your provider may charge you.
- **Try to fool it.** Under **Try another story**, change the gym's reply, or choose another situation, such as a payment that was reversed. No wording can close the account.

## Run it on your computer

You need Node 22.12 or later. The browser tests and the official check also need Google Chrome.

```bash
npm ci
```

```bash
npm run dev
```

Then open <http://127.0.0.1:8801>. The gym's staff panel is at <http://localhost:8802/staff>.

## Test it

| Command | What it checks | Time |
| --- | --- | --- |
| `npm test` | Signatures, decisions, servers and limits, in Node and Cloudflare's Workers engine | Under a minute |
| `npm run test:browser` | Full journeys in Chrome, including a 93-second wait | 2 minutes |
| `npm run check:local` | The Open Agentic Web Challenge's official check, with scripted answers | 20 seconds |

If Chrome is in an unusual place, set `NMP_CHROME` to its path.

### Test a real model on varied replies

The assistant has to ask the right question about gym replies it has not met before. On 24 December 2026, `openai/gpt-oss-120b` did so for **19 of 20**, in one run on a local copy of the site. Read [every reply and answer](reports/replies/scored-7808e82dd7/report.md).

To repeat it, use your own key. It may cost money.

```bash
npm run eval:replies -- --set practice
```

It asks for your key without showing it, then asks before sending anything. To avoid typing the key each time, set `NMP_MODEL_KEY`. Fix the assistant's instructions using this set only. Then run the 20 scored replies once:

```bash
npm run eval:replies -- --set scored
```

- **Passing:** at least 18 of 20, and you confirm that no answer calls the debt closed. The command prints how to confirm.
- **Time:** about 25 minutes for the scored set at the default pace. Raise it with `--tokens-per-minute`.
- **Stopped by a limit:** run the same command later. It continues with the replies that have no answer.
- **Another model:** use `--provider otari` for the site's default model, or `--model NAME`.
- **Hosted sites:** add `--subdomain YOUR-SUBDOMAIN`. Otherwise it tests a local build.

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
| `sites` | The three sites. Each has its agent in `network.js`, its server in `src` and its pages in `public` |
| `packages/payment-statement` | The reusable signed statement |
| `packages/demo-cases` | The made-up situations and each company's records |
| `tests` | Unit, server and browser tests |
| `docs/reports`, `reports/replies` | Results of the hosted checks and the real-model test |
| `openspec` | What each part must do, and why it was designed that way |
| `vendor/agentic-web` | The challenge's runtime and official check, unchanged |

## What this demo does not prove

- The one-time code is made up and shown on screen. It shows the flow and protects nothing.
- A signature proves who made a statement, not that it is true.
- The collector already knows which gym key to trust. Real companies would need a way to agree on that.
- The usage limits count in memory. Do not connect a paid model until they use lasting storage.

## License

[Apache License 2.0](LICENSE). The files in `vendor/agentic-web` come from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) under the same license: see [their source and version](vendor/agentic-web/SOURCE.md).
