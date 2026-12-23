# Not My Problem

* **Author:** konalakshmiravali
* **Date:** 2026-12-23

## Overview

A customer pays her final gym bill on 3 March. On 10 March the gym sells her account to a debt collector, using an old file that still shows the bill as unpaid. The collector demands the money.

The gym can prove she paid, but it no longer controls the account. The collector can close the account, but it has no proof. Neither contacts the other.

Her agent works out which fact the collector is missing, gets it from the gym, takes it to the collector and checks that the account was closed. If the payment cannot be matched, staff get the one question that is still open.

This is a hackathon entry of three public websites: the customer's case site, the gym and the collector. The companies are fictional and the records are made up. Nothing is built yet.

**How it was reviewed.** Seven independent reviewers read the concept and the challenge repository: architecture, technical reuse, scope, reader experience, delivery, structure and inventive alternatives. All seven completed. They read code but ran none. Changes they suggest are marked as proposals, or as accepted where the author has agreed.

File references are relative to the challenge repository, `cognizant-ai-labs/agentic-web`, at commit `1dea725`.

## Analysis

**Verdict: the problem is worth building, but the concept as written does not work.** The two central steps, "takes that to the collector" and "checks that the account was closed", both failed without design changes. The author has since accepted changes for both; they are untested.

### Three problems the reviewers found first

**1. The collector has no reason to believe the gym's confirmation.** Six of the seven reviewers rated this a blocker, or tied it to one. The gym's answer passes through the customer's browser, and possibly through an AI model, before it reaches the collector. The customer could change it. It would be worth no more than a forwarded email.

*Accepted:* the gym's server issues a signed statement containing the account, amount, cleared date, sale date and an expiry. The collector's code checks the signature. The model carries only a reference and never retypes the facts. The alternative, not chosen, was for the collector's server to look the reference up at the gym. Signing is not new here: Firm Offer already does it (`docs/agentic_websites.md`, line 220).

**2. The closure check would not work.** There are two separate causes:

- The runtime allows one call to each partner per customer message, so "submit, then check" in one message skips the check (`skills/agentify-website/runtime/runner.js`, lines 68-79).
- A company's change happens in its own window. Without a server, the change exists only in that window (`skills/agentify-website/references/linking.md`, lines 154-156). A later check would not see the closure.

*Accepted:* give the collector a small server that stores each case, and use three customer steps: ask the gym, submit to the collector, check the status. Show "closed" only after a fresh read of the collector's record. If the outcome is unclear, read the status and never resubmit.

**3. An email may do much of the same job.** The customer can send her bank record to the collector as a written dispute. The collector could also ask the gym itself, since it has a reason to.

The surviving argument is narrow. A gym balance of zero can mean *paid* or *sold*. Someone has to notice that "zero" does not answer the collector's question, ask for the payment date, and confirm that the collector acted. The demo should show the agent noticing this. The accepted answer to why the collector does not simply ask the gym is under Key Decisions.

### Other significant findings

- **The payment lookup could expose other people's records.** The gym can check which site is asking, but not who the customer is (`linking.md`, lines 77-80). *Accepted:* the customer proves the account is hers in the gym's own window. This replaces the simple read-only lookup and adds a window.
- **The failure run could reveal a stranger's account.** *Proposal:* tell the customer only that staff must check. Show the other account number to gym staff alone.
- **"Paid before the sale" is not enough to close an account.** The payment might be partial, reversed or for another month. *Proposal:* use the decision table below.
- **The staff question has no recipient and no ending.** *Proposal:* it goes to gym staff, because the mismatch is in the gym's records. The account shows "disputed, needs one answer". The customer is told that nobody will notify her automatically and that she must reopen the case.
- **Slow customers could cause false errors.** One reviewer found that the 90-second limit appears to keep running while the customer is in a company's window. Separate steps reduce this risk, but it needs a test.
- **The story is hard to follow in two minutes.** *Proposal:* open with "Paid 3 March. Sold 10 March. Still being chased." Keep that timeline on screen, beside "what the gym knows" and "what the collector knows".
- **The name can sound like the brush-off itself.** *Proposal:* add a subtitle, such as "Already paid? Get the collector to close it."
- **Passing the official check does not prove the main story works.** It never contacts partner sites (`conformance/README.md`, lines 16-20). It also presses real actions with made-up values, so the collector must use resettable test data.
- **Judges may not have a model key.** *Accepted:* offer a labelled guided run that uses the same company code, alongside the real agent chat that the check requires.

### Proposed decision table

| What the gym finds | Result |
| --- | --- |
| Account matches, full balance paid, cleared before the sale, not reversed | Collector closes the account |
| Payment sits under a different account number | Not closed. Gym staff get the exact question |
| Payment cleared on the day of the sale | Not closed. Staff review |
| Partial, pending or reversed payment, or cleared after the sale | Not closed. The missing or different fact is named |
| Zero balance but no payment record | "Cannot tell paid from sold". Never treated as paid |
| Gym does not answer | Bank record sent, labelled unconfirmed. It can never close the account by itself |

### Trade-offs the reviewers tried to remove

| Conflict | Pattern | Proposed way out | Cost |
| --- | --- | --- | --- |
| The customer carries the proof, but the collector should not have to trust her | Intermediary | The gym signs it and the collector checks it | A signing key to protect |
| The gym must share enough to settle the case without exposing records | Extraction | The customer proves who she is at the gym, and only the result leaves | One more window |
| Strong proof is slow, and the gym may stall | Beforehand cushioning | Record the dispute with the collector first, then add the gym's proof | One more step in a short demo |
| A person must be able to help after the browser tab closes | Segmentation | Store the question under a case reference that can be reopened | A small staff screen |

**The dispute-first order was not chosen for the demo.** It protects the customer sooner, but relies on an unverified legal rule and lengthens the story. A real service might need it.

### How it compares with existing entries

No consumer debt-collection entry turned up in keyword searches of the directory. The format is familiar, though:

- **Owed** (lines 173-175) is the closest. It asks two fictional banks for records, decides with plain code and drafts a letter for the user to send.
- **Wren & Ash and Redwharf** (lines 227-228) pass a damaged-parcel claim between two companies, with staff approval.
- **Blanc** (line 230) searches several companies' private records and has the customer prove ownership in the company's own window.

What looks different here: **one company's confirmed fact changes another company's decision, and the result is checked.** These comparisons use the directory descriptions; the sites were not opened.

### Ideal Final Result

The customer states the problem once. The gym's own system vouches for the payment, the collector's own rule closes the account, and a separate check confirms it. A person is involved only when one specific fact is missing. The model explains and guides, but never carries or decides a fact that matters.

## Goals vs. Non-Goals

**In-Scope Goals**

- Close one paid debt across three websites, and confirm the closure with a separate read.
- Show the agent recognising that a zero balance does not prove payment.
- Have each company's own code make its decision.
- Release a payment statement only after the customer proves the account is hers.
- Refuse to declare a match when account numbers differ, and give staff the exact question.
- Pass the official check on the submitted sites, and tell the story in under two minutes.

**Out-of-Scope Non-Goals**

- Legal advice, real companies, real records or real payments.
- Background monitoring or automatic notifications.
- Rules outside the United States.
- A model making either company's decision.
- *Proposal:* gym refunds, credit report correction, and disputes over whether the debt was ever owed.

**Proposed order of cuts if time runs short**

1. Reduce the "gym does not answer" route to a sentence.
2. Reduce the staff screen to one panel.
3. Use one page design for all three sites.

Do not cut the closure check or the account mismatch run.

## Alternatives Weighed

- **Refund for a no-show at an overbooked hotel.** Rejected by author: the hotel's manager already had the evidence, the records and the authority, so the agent added nothing to an email.
- **Refused no-claims discount on car insurance.** Not chosen: a standard letter often settles it.
- **Energy bill after moving out.** Not chosen: the landlord may become liable, so has a reason to stall.
- **Collector looks the payment up at the gym by reference.** Not chosen: it needs a direct connection between the two companies, while a signed statement can be checked without one.
- **Record the dispute with the collector before asking the gym.** Not chosen for the demo: it adds a step and relies on a legal rule that has not been verified.
- **Gym hires a collector instead of selling the debt.** Set aside during ideation: the gym could then call the collector off, leaving one company with both the evidence and the decision.

## Key Decisions & Staging for Next Steps

**Decided**

- The dispute is a gym bill that was paid before the account was sold.
- The gym's server signs its payment statement, and the collector's code checks the signature. The model carries only a reference.
- The collector has a small server that stores each case.
- The customer proves the gym account is hers in the gym's own window, with her membership number and a one-time code sent to the email address the gym has on file. The demo shows a made-up code on screen. The gym releases the signed statement for that account only.
- The gym is asked first. If it does not answer, the customer's bank record goes to the collector, labelled unconfirmed.
- The sites are hosted on Cloudflare, with a database for the collector's cases, provided the first build step works there.
- Visitors use their own model key. A labelled guided run works without one.
- The customer takes three steps: ask the gym, submit to the collector, check the status. "Closed" appears only after a fresh read of the collector's record.

**Working assumptions, not yet challenged by the author**

- The gym sold the account, and only the collector can close it.
- Three separate sites, fictional companies and US rules.
- The failure run uses a payment recorded under a different account number.

**Why the collector does not simply ask the gym (accepted)**

It could, but it has no reason to until someone says the file is wrong, and the customer is the one who knows. She has dealt with both companies and can ask the gym for her own payment record. Her agent turns "I already paid" into proof the collector can check immediately. The weak point: the sale already gives the collector a contact at the gym, and speed depends on the gym offering this service.

**Still open for the design document**

1. Does the customer finish reading and confirming inside a company's window before the 90-second limit causes a false error? The first build step should test this.
2. The decision table, the staff question route and the order of cuts are proposals. The design document should confirm or change them.
3. Which sites must be submitted and pass the official check? The contest rules need to be read directly.

**Proposed first build step.** Before any design work, test the riskiest path with bare pages on real hosts: the gym signs a statement, the collector checks it and closes the account, and a separate read shows it closed. Then run the official check. If this fails, reduce the scope before building screens.

**Unverified claims**

| Claim | Status |
| --- | --- |
| Deadline of 11 January 2027 at 9:30 pm IST, video length and judging criteria | Reported by the author. The contest page blocked automated access |
| A collector must pause after a timely written dispute | From search summaries. The regulator's page could not be opened |
| Sellers buy back accounts that were paid before the sale | From a search summary of industry commentary. The source document could not be opened |
| Sellers often take 30 to 60 days to answer buyers' requests | From a search summary of a 2013 FTC study. The report could not be opened |
| The runtime supports the full journey | Read in the code. Not tested |
