# Not My Problem

* **Author:** konalakshmiravali
* **Date:** 2026-12-23

## Overview

A customer pays her final gym bill on 3 March. On 10 March the gym sells her account to a debt buyer, using an old file that still shows the bill as unpaid. That buyer resells it to a collector, who has never dealt with the gym and now demands the money.

The gym can prove she paid, but it no longer controls the account. The collector can close the account, but it has no proof. The customer is the only link between two companies that each have half the facts.

Her agent works out which fact the collector is missing, gets it from the gym, takes it to the collector and checks that the account was closed. If the payment cannot be matched, staff get the one question that is still open.

This is a hackathon entry of three public websites: the customer's case site, the gym and the collector. The companies are fictional and the records are made up. Nothing is built yet.

**How it was reviewed.** Two rounds, each with seven independent reviewers. The second round saw the revised design but not the first round's findings, and was also asked whether the entry could win. All fourteen reviews completed. Reviewers read code and directory listings. They ran nothing and opened no rival site. Their suggestions are marked as proposals until the author accepts them.

File references are relative to the challenge repository, `cognizant-ai-labs/agentic-web`, at commit `1dea725`. `runtime/` and `references/` are inside `skills/agentify-website/`.

## Analysis

**Verdict of the second round: the design can work, but it was not yet a first-place entry.** The story is clear and the runtime appears able to support it. The reviewers who judged its chances said rivals already show each of its mechanisms, the agent looks replaceable by a simple rule, and nobody else can reuse anything.

One reviewer, reading as a judge, scored the concept as described:

| Criterion | Score out of 5 | What holds it back |
| --- | --- | --- |
| Technical implementation | 3 | Nothing is built, and the runtime is untested for this design |
| Design | 2 | The concept describes rules, not what the customer sees |
| Potential impact | 3 | Two fictional companies must both cooperate |
| Quality of the idea | 3 | A strong story, but familiar mechanisms and a thin role for the agent |

### What stopped it winning

The author has accepted a change for each of these four. None is built or tested.

**1. The agent looked like a single rule in code.** Its one insight is that a zero balance can mean *paid* or *sold*. A fixed form asking for the payment date would do the same job. The signed statement also always contains that date, so the agent has nothing to work out.

*Accepted:* the collector publishes what it needs before it will close an account. The gym first gives an ordinary, unsigned reply in its own words. The agent compares the two, says what is missing and asks for it. Visitors can change the gym's reply and see the agent's next question change. No wording can close the account, because the collector's code accepts only a valid signed statement.

**2. The answer to "why doesn't the collector ask the gym?" was weak.** An email also tells the collector that its file is wrong, and the sale gives it a contact at the gym.

*Accepted:* the debt was sold twice. The gym sold it to a first buyer, who resold it to the collector now chasing her. This collector never dealt with the gym, and the gym does not know who holds the account. The customer really is the only link. This changes the story text and does not need a fourth site. The pitch against email becomes: "An email starts an investigation. This arrives with an answer the collector can check."

**3. Nothing was left for others to use.** Potential impact reportedly includes tools shared with the community, and several strong rivals publish one.

*Accepted:* publish the payment statement format, the code that checks it, and valid and invalid examples. Show that it works for a second case, such as a closed energy account, without changing the code.

**4. Judges without a model key would never see the agent think.** They would see only the scripted guided run.

*Accepted:* pay for a small model with a daily limit and a hard spending cap, and keep the visitor's own key and the guided run as fallbacks. This replaces the earlier decision that visitors use their own key. It costs money, and the service must stay up during judging. If it fails, the official check could fail the site, so the page must keep a key field.

### Technical corrections

- **One question per company per message.** The runtime skips a second call to the same company (`runtime/runner.js`, lines 68-79). The gym's first reply, the follow-up question, the submission and the status check must be separate steps. *Proposal:* each is a visible button that sends its own message.
- **A slow customer can lose the proof.** The 90-second limit does not pause while a company's window is open (`runtime/engine.js`, lines 167-181; `runtime/ui.js`, lines 1002-1046). The gym could issue the statement and the case site never receive it. *Proposal:* prefill the made-up code, and let the gym reissue a statement.
- **Send the signed statement itself, not a reference.** With a reference, the collector would have to contact the gym, which weakens the pitch. The runtime can carry private data between sites without showing it to the model (`runtime/runner.js`, lines 688-703). The written guide says otherwise (`references/linking.md`, lines 32-34), so test this first. *Proposal:* replaces the accepted reference design.
- **Each company needs its own agent on the case site.** Private data goes to every company an agent calls, so a shared agent would leak data between them.
- **The statement must be tied to one dispute.** *Proposal:* add the collector's case number, the intended collector, a unique number and the gym's key name. Sending it twice must return the first result.
- **"Closed" must not depend on a model's wording.** *Proposal:* the case site's own code reads the collector's status and draws the result.
- **Each visitor needs a separate case.** Otherwise the first judge closes the account and the next finds it already closed. *Proposal:* a fresh case per visitor, with a reset.
- **The official check needs a real chat.** The page must run a published agent and offer a local action. Three buttons and a scripted run would not pass (`conformance/README.md`, lines 447-449).

### Strongest rivals

Based on directory listings only, in `docs/agentic_websites.md`:

| Entry | What it already shows |
| --- | --- |
| Firm Offer (line 220) | Signed, expiring statements checked by code, with a published format |
| Chit (lines 252-254) | Signed permissions kept from the model, with an open library |
| Blanc (line 230) | Proof of ownership in each company's own window, plus staff screens |
| Soi (line 89) | A real model without a key, real public rules and a reusable kit |
| One Notice (line 86) | One person dealing with several organisations, with a reusable log |

The video should not lead with signatures, windows or consent cards. What did not appear in those listings is **two companies that contradict each other, and one changing its record because of the other's proof.** No consumer debt-collection entry turned up in searches.

### The moment to remember

Both companies appear side by side, each saying "not my problem". The gym answers, "Balance: zero." It looks settled. The agent says: **"That doesn't prove she paid. It could mean you sold the debt. When did the payment clear?"** The date appears, crosses to the collector, and its record changes from *Unpaid* to *Closed*. The line to remember is **"Zero didn't mean paid."**

### Proposed decision table

| What the gym finds | Result |
| --- | --- |
| Account matches, full balance paid, cleared before the sale, not reversed | Collector closes the account |
| Payment sits under a different account number | Not closed. Gym staff get the exact question |
| Payment cleared on the day of the sale | Not closed. Staff review |
| Partial, pending or reversed payment, or cleared after the sale | Not closed. The missing or different fact is named |
| Zero balance but no payment record | "Cannot tell paid from sold". Never treated as paid |
| Gym does not answer | Account stays open, marked unconfirmed |

In the different-account case, the customer is told only that staff must check. Only gym staff see the other account number.

### Trade-offs the reviewers tried to remove

| Conflict | Pattern | Proposed way out | Cost |
| --- | --- | --- | --- |
| The model should matter, but must not decide | Inversion | Visitors vary the gym's reply; code still makes every decision | A live model may answer badly, so replies need testing |
| Judges need no key, but the agent must be real | Beforehand cushioning | A capped, paid model with two fallbacks | Money, and a service to keep running |
| Follow-up questions are needed, but each message allows one | Segmentation | A separate visible step for each question | More clicks |
| Weak evidence is useless, but strong evidence is slow | Segmentation | Unconfirmed evidence pauses the account; only proof closes it | An extra state. Optional |

### Ideal Final Result

The customer explains once. Every "no" names the fact that would make it a "yes". The gym's own system vouches for the payment, the collector's own rule closes the account, and a separate check confirms it. The model explains and guides, but never decides.

## Goals vs. Non-Goals

**In-Scope Goals**

- Close one paid debt across three websites, and confirm the closure with a separate read.
- Show the agent rejecting an answer that sounds helpful but does not settle the question.
- Have each company's own code make its decision.
- Release a payment statement only after the customer proves the account is hers.
- Refuse to declare a match when account numbers differ, and give staff the exact question.
- Publish a reusable payment statement format and checker.

**Proposed measures of success**

- The case site passes the official check, and so do the other two if the rules require it.
- A valid statement closes the account. Altered, expired, reused and wrong-account statements never do.
- The agent picks the right missing fact in at least 18 of 20 varied gym replies.
- A first-time visitor finishes without help.
- The story fits in under two minutes.

**Out-of-Scope Non-Goals**

- Legal advice, real companies, real records or real payments.
- Background monitoring or automatic notifications.
- Rules outside the United States.
- A model making either company's decision.
- *Proposal:* gym refunds, credit report correction, and disputes over whether the debt was ever owed.

**Proposed cuts to pay for the additions**

- Sending the customer's bank record. It adds sensitive data and can never close the account. This replaces an accepted fallback.
- A full gym staff screen. One plain panel shows the question.
- A gym database, separate designs for each company, and extra receipt or tamper displays.

## Alternatives Weighed

- **Refund for a no-show at an overbooked hotel.** Rejected by author: the hotel's manager already had the evidence, the records and the authority, so the agent added nothing to an email.
- **Refused no-claims discount on car insurance.** Not chosen: a standard letter often settles it.
- **Energy bill after moving out.** Not chosen: the landlord may become liable, so has a reason to stall.
- **Gym hires a collector instead of selling the debt.** Set aside during ideation: the gym could then call the collector off, leaving one company with both the evidence and the decision.
- **Collector looks the payment up at the gym by reference.** Not chosen: it needs a direct connection between the two companies.
- **Record the dispute with the collector before asking the gym.** Not chosen for the demo: it adds a step and relies on a legal rule that has not been verified.
- **Add a second collector as a fourth party in the demo.** Suggested by one reviewer, not recommended: it risks overloading a two-minute video. Telling the story as a debt sold twice gives most of the benefit.

## Key Decisions & Staging for Next Steps

**Decided**

- The dispute is a gym bill that was paid before the account was sold.
- The gym's server signs its payment statement, and the collector's code checks the signature.
- The collector has a small server that stores each case.
- "Closed" appears only after a fresh read of the collector's record.
- The customer proves the gym account is hers in the gym's own window, with her membership number and a one-time code. The demo shows a made-up code on screen.
- The gym is asked first.
- The sites are hosted on Cloudflare, provided the first build step works there.
- The debt was sold twice: the gym sold it to a first buyer, who resold it to the collector now chasing the customer. This collector never dealt with the gym. The first buyer appears only in the story, not as a site.
- Visitors can change the gym's reply and see the agent work out what is still missing. The collector's code still accepts only a valid signed statement.
- The payment statement format, the code that checks it, and valid and invalid examples are published for others to use.
- The author pays for a small model with a daily limit and a hard spending cap, so visitors need no key. Visitors may still use their own key, and a labelled guided run is the last fallback.

**To confirm in the design document**

1. The technical corrections listed in the Analysis, including sending the signed statement itself as private data.
2. The proposed cuts, including dropping the customer's bank record, which was accepted earlier as a fallback.
3. The decision table and the measures of success.
4. The model, its expected cost and the spending cap. No money is spent until the author approves an estimate.

**Proposed schedule**

These are checkpoints worked back from the deadline, not effort estimates.

| Date | Finish |
| --- | --- |
| 23-24 December | Author confirms the contest rules. One page defines the statement and each company's rules. Three bare sites are online |
| 25-26 December | Bare round trip: gym statement, collector check, fresh status read, with one deliberately slow customer |
| **27 December** | **Go or no-go.** Go if the round trip works three times in a row on real hosting and the case site passes the official check |
| 28-31 December | Complete main run, with a separate case per visitor |
| 1-3 January | Agent responses to varied replies, different-account run, guided run |
| 4-5 January | Design and wording. No new features after 5 January |
| 6-7 January | Fixes, one outside tester, full official check |
| 8-9 January | Record the video and submit |
| 10 January | Spare day |

**Unverified claims**

| Claim | Status |
| --- | --- |
| Deadline of 11 January 2027 at 8:00 am PST (9:30 pm IST) | A search summary of the official rules matches the author's date. The page itself could not be opened |
| Four equal criteria, video under two minutes, narrated in person | From third-party summaries. Confirm on the official page |
| A collector must pause after a timely written dispute | From search summaries. The regulator's page could not be opened |
| Sellers often take 30 to 60 days to answer buyers' requests | From a search summary of a 2013 FTC study. The report could not be opened |
| Rival entries work as their listings describe | Listings read only |
| The runtime supports the full journey | Read in the code. Not tested |
