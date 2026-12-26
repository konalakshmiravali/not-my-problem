# Proposal

## Why

Visitors can edit the gym's reply, so the assistant must cope with wording nobody rehearsed. Each real-model test has passed only once since the last fix. The brief's target is the right missing fact in at least 18 of 20 varied replies, and nothing measures that yet.

The assistant is also told to ask about one fact only: the date the payment cleared. For "A payment of $40.00 cleared on 3 March 2026.", the useful question is about the amount.

Source: the author's concept notes, "Proposed measures of success".

## What Changes

- **One useful question.** The assistant asks about the fact the gym's reply leaves open: the account, a reversal, the amount or the date. If the reply leaves none open, it asks nothing. It always says a signed statement is still needed.
- **Fixed wording for the questions.** The collector publishes them with its requirements. The model chooses which one to ask, and code can check the choice exactly.
- **A stray sentence removed.** The assistant explains a zero balance only when the gym mentions one.
- **An evaluation command.** `npm run eval:replies` runs step 1 in a real browser for each reply, checks the answer in code and writes a report. It paces itself for free plans and can resume.
- **Two sets of replies.** Eight practice replies are for improving the instructions. Twenty others are for the score.

### Not in this change

- A paid model for visitors. It needs an approved cost estimate first.
- A second AI model as the judge.
- Steps 2 to 4, whose results are decided by code.
- Design polish and video.

## Capabilities

### New Capabilities

- `reply-evaluation`: how the assistant's answers to varied gym replies are run, checked, scored and reported.

### Modified Capabilities

- `customer-case-journey`: the assistant asks about the fact left open, not only the date.
- `collector-case-decision`: the published requirements include the question to ask for some facts.

## Impact

- **Code:** the case agent's instructions, the collector's requirements, one new script and its reply sets. The runtime copy stays unchanged.
- **Deployment:** the collector and case site need redeploying, because the questions and instructions are on them.
- **Cost:** a full run is about 160 model requests and 160,000 input tokens. At the prices listed for `openai/gpt-oss-120b` on Groq in December 2026 ($0.15 per million input tokens and $0.60 per million output), that is under $0.10. It uses the author's key, and only after the author agrees.
- **Time:** at least 20 minutes for the 20 replies on Groq's free plan, and possibly two days if its daily request limit is 100.
