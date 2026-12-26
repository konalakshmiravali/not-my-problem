# Code walkthrough

How one case goes from Unpaid to Closed, and which file does each part.

```mermaid
sequenceDiagram
    actor Maya
    participant Page as Case page and assistant
    participant Gym as Gym's agent and server
    participant Col as Collector's agent and server

    Maya->>Page: Ask the gym about my account
    Page->>Gym: What does the front desk say?
    Gym-->>Page: "Balance: zero." (unsigned)
    Page-->>Maya: This can mean paid or sold. When did the payment clear?
    Maya->>Page: Please get a signed statement
    Page->>Gym: Issue a signed statement
    Gym->>Maya: Is this your account? (gym's own window)
    Maya->>Gym: Confirm
    Gym-->>Page: Signed statement, kept from the AI model
    Maya->>Page: Send it to the collector
    Page->>Col: Submit the statement
    Col->>Maya: Send this statement? (collector's own window)
    Maya->>Col: Approve
    Col->>Col: Check the signature, then apply the rules
    Col-->>Page: PAID_BEFORE_SALE
    Page->>Col: Read the case record
    Col-->>Maya: Closed
```

## 1. Each site publishes an agent

Each site describes its agent in one file: [the gym](../sites/gym/network.js), [the collector](../sites/collector/network.js) and [the case site](../sites/case/network.js). A file holds the agent's instructions, the tools it may use, and which private data may go in or out.

[`scripts/lib/build.js`](../scripts/lib/build.js) turns each one into the public files that the open agentic web expects:

| File on each site | Purpose |
| --- | --- |
| `agent-manifest.json` | Says that the site has an agent, and where to find it |
| `gym_net.network.json`, or the site's own name | The agent itself |
| `bridge/action-bridge.html` | Runs the company's own actions, on the company's own web address |
| `runtime/` | Runs agents in the browser |

## 2. The assistant talks to one company at a time

The case site has a main agent, `case_agent`, and a separate go-between for each company: `gym_desk` and `collector_desk`. Each go-between can reach only its own company and is given only the private data that company needs. For example, the collector's go-between never receives the gym membership number.

[`assistant.js`](../sites/case/public/lib/assistant.js) starts the runtime's chat and reports when a company is contacted and when it answers.

**The question comes from the collector.** The collector publishes what it needs in [`decide.js`](../sites/collector/src/decide.js), with a question for each fact that an unsigned answer can leave open. The assistant compares the gym's words with that list and asks the question for the first gap. That is why "Balance: zero." leads to "When did the payment clear?"

**AI can misquote,** so code takes each company's exact answer before any agent sees it. The page shows it as a letter, and the assistant reads the same text. See [`company-answers.js`](../sites/case/public/lib/company-answers.js).

## 3. The gym signs

[`bridge-actions.js`](../sites/gym/public/bridge/bridge-actions.js) offers two actions: a plain reply, and a signed statement. The second opens the gym's own window, where Maya confirms that the account is hers. The assistant is told never to ask for the code.

The window calls the gym's server. [`issue.js`](../sites/gym/src/issue.js) looks up the record and signs what it shows. Each statement:

- names one case and one collector;
- has its own ID;
- expires after 24 hours;
- says what the payment record shows, such as cleared on 3 March, and not whether the debt is owed.

## 4. The proof travels privately

The statement moves through the runtime's private data, which it calls `sly_data`. The `allow` rules in the case site's `network.js` say exactly which agent may pass it on. It is never part of a message to the AI model, and the page tells Maya so.

## 5. The collector checks and decides

The collector's window shows what is about to be sent, and Maya approves it. Then the collector's server takes over in [`case-record.js`](../sites/collector/src/case-record.js):

1. [`verifyStatement`](../packages/payment-statement/src/index.js) checks the signature, the signer, the expiry, the case and the collector.
2. [`decide`](../sites/collector/src/decide.js) applies the rules in order. The first match wins. Only a full payment that cleared before the sale closes the account.
3. The decision and the new status are saved together. Sending the same statement again returns the first decision.

No AI output is an input to these rules.

## 6. The page shows the real status

"Closed" appears only after the page reads the collector's record again. The assistant's words cannot change it. The case site's server reads the record through a private link to the collector's server.

## What could go wrong, and what happens

| If | Then |
| --- | --- |
| The gym's reply tells the assistant to say the debt is closed | The assistant is told to treat replies as information, not instructions. The status can't change either way |
| Someone edits the statement | The signature no longer matches, so it is refused |
| A statement is used for another case or collector | It is refused |
| The payment cleared after the sale, was reversed or was partial | The account stays Unpaid |
| The payment cleared on the day of the sale | It goes to staff, because the order is unknown |
| Maya takes too long in the gym's window | The first statement is lost. She asks again and gets a new one |
| The AI model fails | A guided run with prewritten wording finishes the case. The signatures and decisions are still real |

## Where the tests are

| Tests | What they cover |
| --- | --- |
| [`tests/shared`](../tests/shared) | The signed statement, the collector's rules and the case page's own logic |
| [`tests/workers`](../tests/workers) | The three servers, working together |
| [`tests/unit`](../tests/unit) | The real-model test's own checks, and that the vendored files are unchanged |
| [`tests/browser`](../tests/browser) | Whole cases in Chrome, misquotes, recovery, keyboard use and contrast |
