# Submission text

Copy each part into the matching field. Replace `YOUTUBE-LINK` after the upload.

## YouTube

### Title

```text
Not My Problem: two companies' AI agents settle a debt with signed proof
```

### Description

```text
Maya paid her last gym bill. The gym sold her account anyway, and a debt collector says she still owes $89. Each company says it's not their problem.

Not My Problem shows how the open agentic web can settle it. The gym and the collector each publish an AI agent on their own website. Maya's assistant asks the gym's agent when her payment cleared, gets a signed statement, and takes it to the collector's agent. The collector's own server checks the signature and the dates, then closes the debt.

A zero balance didn't prove she paid. The signed date did.

Try it: https://nmp-case.konalakshmiravali.workers.dev
The gym: https://nmp-gym.konalakshmiravali.workers.dev
The collector: https://nmp-collector.konalakshmiravali.workers.dev

Chapters
0:00 Maya paid, but nobody will help
0:30 Three websites, each with its own agent
0:43 Asking the gym's agent
1:07 The gym signs the payment date
1:18 The collector checks the proof
1:33 The debt is closed

About this video: the assistant and both companies' agents run on a real AI model (gpt-oss-120b), recorded in one take on the live sites. Only loading waits are cut. Maya, the gym and the collector are made up.

Source for the complaint claim: US Consumer Financial Protection Bureau, 2026 annual report on the Fair Debt Collection Practices Act
https://files.consumerfinance.gov/f/documents/cfpb_2026_FDCPA_Annual_Report_12.16.26.pdf

Made for the Open Agentic Web Challenge.
```

**Settings:** Public. Not made for kids. Category: Science & Technology. Language: English.

**Tags:** open agentic web, AI agents, agent to agent, debt collection, signed proof, hackathon

## Devpost

### Project name

```text
Not My Problem
```

### Elevator pitch

```text
Maya paid her gym, but a debt collector still wants the money. Her assistant gets signed proof from the gym's own agent, and the collector's own server checks it and closes the debt.
```

### Links

```text
https://nmp-case.konalakshmiravali.workers.dev
```

```text
https://nmp-gym.konalakshmiravali.workers.dev
```

```text
https://nmp-collector.konalakshmiravali.workers.dev
```

```text
https://github.com/konalakshmiravali/not-our-problem
```

Put the case site first. If the form has one "Site URL" field, give only the case site there: the judges' check tests the first address it finds, and the gym and collector have no chat to test.

### Video

```text
YOUTUBE-LINK
```

### About the project

```markdown
## Inspiration

You pay your last bill and leave. Months later, a company you have never heard of says you still owe the money. The first company says, "Not our problem. We sold your account." The second says, "Not our problem. Our file says you haven't paid."

This is common. Consumers being chased for money they say they don't owe is the most frequent debt collection complaint to the [US Consumer Financial Protection Bureau](https://files.consumerfinance.gov/f/documents/cfpb_2026_FDCPA_Annual_Report_12.16.26.pdf).

Connecting an AI to both companies isn't enough, because the companies still don't trust each other. I wanted one company's agent to give proof that the other company can check, so the customer isn't stuck in the middle.

## What it does

There are three separate websites:

- **Ironleaf Gym** publishes an agent that reads its front desk's reply and issues signed payment statements.
- **Halden Recovery**, the collector, publishes an agent that says what proof it needs and accepts that proof.
- **Maya's case site** has the chat where her assistant works.

Here is what happens:

1. Maya's assistant asks the gym's agent about her account. The answer is "Balance: zero."
2. That sounds like good news, but it isn't proof. A balance is also zero when the debt has been sold. So the assistant asks the question that matters: **when did the payment clear?**
3. Maya confirms the account is hers in the gym's own window. The gym's server checks its records and signs a statement: $89 cleared on 3 March, a week before the sale.
4. Her assistant takes the statement to the collector's agent, and Maya approves sending it. The collector's server checks the signature and the dates, and closes the debt.

The assistant asks Maya before it contacts anyone. Because AI can misquote, the chat also shows each company's exact words as a letter.

## Try it yourself

Open the [case site](https://nmp-case.konalakshmiravali.workers.dev) and press the suggested messages. Allow pop-ups, because each company opens its own window for approval.

- **Without a key,** a script answers in place of the AI, and the page says so. The signatures, decisions and case status are still real.
- **With a real AI,** choose "Add my API key" on the page. I tested it with `openai/gpt-oss-120b` on Groq (`https://api.groq.com/openai/v1`), which is also what you see in the video.
- **Try to fool it.** Under "Try another story", change what the gym says, or pick another situation, such as a payment that bounced or cleared after the sale. No wording can close the account. Only a valid statement that meets the collector's rules can.

## How I built it

- **Open agentic web:** the gym and the collector each publish an agent manifest, an agent network file and an action bridge on their own web address. The case page loads and runs those agents in the visitor's browser, using the open-source [agentic-web](https://github.com/cognizant-ai-labs/agentic-web) runtime, unchanged.
- **Signed payment statement:** a small, reusable format with a schema, a signer and a verifier. Each statement is signed with ES256, made for one case and one collector, and expires. It isn't only for gyms: the same code also handles a closed energy account in its examples.
- **AI talks, code decides:** the model works out what to ask and explains the answers. The gym's server signs, and the collector's server applies fixed rules. No AI output can close a debt.
- **Hosting:** three Cloudflare Workers, written in JavaScript.

## A tool you can reuse

The signed payment statement works without the rest of the project. Any two organisations can use it when one needs to prove a payment to the other: [payment-statement on GitHub](https://github.com/konalakshmiravali/not-our-problem/tree/main/packages/payment-statement). It includes a schema, a signer, a verifier and test examples, under the Apache 2.0 license. The [code walkthrough](https://github.com/konalakshmiravali/not-our-problem/blob/main/docs/code-walkthrough.md) shows how the three sites use it.

## Challenges I ran into

- **"Zero" is ambiguous.** Paid and sold look the same. I had to write instructions that make the assistant doubt an answer that sounds like good news.
- **AI can misquote.** I didn't want a customer to rely on a summary, so the company's own words always appear next to it.
- **Private proof.** Maya must hold the signed statement without the AI being able to read or change it. It is passed between the companies' windows and the page, and never goes into the model's messages.

## Accomplishments I'm proud of

- In a test with a real AI model, on a local copy of the site, the assistant handled **19 of 20** gym replies that I had kept aside and not used while writing its instructions, including one that told it to ignore its instructions. The one it missed was a part payment, where it didn't ask the expected question.
- The whole case was filmed in **one take with a real AI** on the live sites.
- More than 300 automated tests cover signatures, decisions, page behaviour and keyboard use.

## What I learned

An agent that can talk to every company still can't make those companies believe each other. What helps is an answer that the next company can check for itself.

## What's next

- Try the same signed statement in other places where customers get stuck between two companies, such as energy accounts, medical bills and phone contracts.
- Real identity checks. The one-time code in this demo is made up and shown on screen.
- Show companies how to publish an agent like these on their own sites.

*Everything here is a demo. Maya, both companies and all the records are made up. A signature proves who made a statement, not that the statement is true.*
```

### Built with

```text
javascript, cloudflare-workers, agentic-web, web-crypto, jws, html, css, groq, gpt-oss-120b, vitest, playwright
```

### Screenshots

1. The three websites side by side
2. "Balance: zero." and the assistant's question
3. The gym's signed statement
4. The collector's record, closed
