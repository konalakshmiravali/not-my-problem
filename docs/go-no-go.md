# Go/no-go guide

Run this on your own computer for the 27 December decision. It needs your Cloudflare login, and the official check cannot reach hosted sites from the cloud session.

You need Node 22.12 or later, Google Chrome, and a Cloudflare account with a `workers.dev` subdomain. The subdomain is on the Workers & Pages page of the Cloudflare dashboard.

## 1. Rehearse without Cloudflare

```bash
npm ci
```

```bash
npm run go-no-go -- --local
```

All five checks should pass in about two minutes. The report is `reports/local/report.md`.

## 2. Run it on Cloudflare

```bash
npx wrangler login
```

```bash
npm run go-no-go -- --subdomain YOUR-SUBDOMAIN
```

This deploys three Workers named `nmp-collector`, `nmp-gym` and `nmp-case`, replacing any with those names. It then runs:

- three round trips in a row, each ending in Closed;
- one customer who waits 93 seconds and recovers with a second statement;
- the official check.

The report is `reports/hosted/report.md`, with the check's full output beside it. Add `--skip-deploy` to test again without deploying.

The official check may say it skipped its real model request because no provider key is set. That is not a failure.

## 3. Try a real model once

This is the only part that uses a real model. It uses your own key and may cost you a small amount.

1. Open the case site and add your key in AI model settings.
2. Send each suggested message, until the case is closed. After the first, does the agent ask when the payment cleared?
3. Under "Try another story", start a new case and change the gym's reply to "Paid. Cleared 3 March 2026."
4. Send the first suggested message. The agent should no longer ask for the date, and should still ask for a signed statement.
5. Compare the agent's dates and amounts with the company's exact words, in the letter above each reply.

Write down what it said and how long each step took. If you skip this, record it as untested.

## 4. Decide

| Result | Decision |
| --- | --- |
| Every check passes and the real model behaves | Go |
| Every check passes, but no real model was tried | Go for the path between the companies. The agent's reasoning is still unproven |
| A round trip or the official check fails | No-go until it is fixed |

Also check the contest rules on whether all three sites must pass the official check. Only the case site is built to. The gym and collector have no chat.
