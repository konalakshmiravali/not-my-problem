# Tasks

Groups 1 to 7 need no input from the author and are built and tested locally in one run. Group 8 needs the author's computer and Cloudflare account, for the 27 December decision.

## 1. Foundations

- [x] 1.1 Create the workspace from design decision 1, with the runtime, build script, official check and licence copied from commit `1dea725`; verify a test confirms the copies match the source
- [x] 1.2 Add the build that writes each site's files from templates and one origins file; verify the official build script accepts all three sites for both local and `workers.dev` origins
- [x] 1.3 Add `npm run keys`, `npm run dev` and the test setup; verify all three Workers serve locally on different origins and the private key is git-ignored
- [x] 1.4 Add `npm run deploy -- --subdomain <name>`, which deploys the collector, gym and case site in that order and stores the gym key as a Worker secret; verify with Wrangler's dry run
- [x] 1.5 Add a browser test helper that runs a step, answers the consent card and handles a company window; verify it with a private marker that crosses gym to collector and appears in no model request
- [x] 1.6 Add `npm run check:local`, which runs the official check as a non-root user with `--scripted-only`; verify it passes on the case site with the template layout

## 2. Payment statement kit

- [x] 2.1 Write the JSON schema and verifier; verify tests cover every scenario in the `payment-statement` spec, including wrong algorithm and wrong issuer for a key
- [x] 2.2 Write the signer and fixture generator; verify it produces gym and closed-energy fixtures, valid and invalid, and that no private key is in the repository
- [x] 2.3 Add the fixture test; verify every fixture gives its listed result in both Node and the Workers test environment, with the clock set far in the future
- [x] 2.4 Write a short README for reusing the kit; verify its example runs exactly as written

## 3. Collector

- [x] 3.1 Write the eight made-up situations from design decision 5a; verify a test finds a situation or a signed fixture for every row of the decision table, and that collector records contain no gym-only data
- [x] 3.2 Write the requirements list and `decide`; verify table tests cover each scenario, the rule order, and that every refusal names a published requirement
- [x] 3.3 Run the energy fixtures through `decide`; verify the results match the gym equivalents with no change to the code
- [x] 3.4 Add the per-case Durable Object with create, submit and status; verify tests for isolated cases, unknown cases, simultaneous duplicates, a reissued statement after closure, and a read straight after closure
- [x] 3.5 Add seven-day deletion, and accept new cases only through the service binding; verify both with tests
- [x] 3.6 Add the submission window and collector agent network; verify in a browser that the window shows the facts and submits, and that the agent's result omits the statement

## 4. Gym

- [x] 4.1 Add the unsigned reply, with the default and the 280-character edit; verify tests for the default, an edited reply and an overlong one
- [x] 4.2 Add the ownership check and signing endpoint, with the key as a Worker secret; verify tests for a right code, a wrong code, and correct facts for every situation
- [x] 4.3 Add the gym's window with the prefilled demo code; verify in a browser that confirm, wrong code, cancel and reissue all behave as specified
- [x] 4.4 Add the plain staff panel; verify it shows the exact question, and that a test searches every other response and public file for the other account number and finds none

## 5. Model access

- [x] 5.1 Add the proxy with request, daily-limit and spending-cap checks ahead of a rule-based answer; verify tests show each refusal stops before `answer`, a failing check refuses, and no outside request is made
- [x] 5.2 Set the manifest to mock mode with the visitor-key route; verify in a browser that the mock badge shows, and that after saving a dummy key no request carrying it reaches the proxy

## 6. Customer case site

- [x] 6.1 Add per-visitor cases, the creation limit, the situation picker and reset; verify in a browser that reload keeps the case and shows its true status, reset replaces it, two tabs do not affect each other, and an eleventh case in a minute is refused
- [x] 6.2 Write the front agent and the two company agents with the field lists in design decision 6; verify a browser test records exactly the listed fields reaching each company
- [x] 6.3 Add the four step buttons; verify each sends one message with at most one company call, and that all are disabled from the press until the message ends
- [x] 6.4 Add the status display, drawn only from the relayed status code; verify tests for unread closure, an agent that falsely claims closure, an unknown code and a failed read
- [x] 6.5 Add messages for declined, cancelled and timed-out steps; verify a run held for over 90 seconds in the gym's window recovers by reissue
- [x] 6.6 Add the labelled guided run; verify in a browser that it closes the matched case, shows a real refusal for another situation, and sends no model request
- [x] 6.7 Offer the key field and guided run when a model fails; verify by forcing the daily limit and reading the message on the page
- [x] 6.8 Add an end-to-end test of the full mocked round trip and one run for every other situation; verify final statuses match the decision table and no model request contains the statement or its signature
- [x] 6.9 Write the root README with local run, test and deploy steps; verify them from a fresh checkout

## 7. Local dress rehearsal

- [x] 7.1 Add `npm run go-no-go`, covering deploy, three round trips, one slow customer, the official check and a report; verify its test steps pass against the local sites, and its deploy step passes Wrangler's dry run
- [x] 7.2 Run the whole local suite from a fresh checkout, including three consecutive round trips; verify everything passes, and save the local report
- [x] 7.3 Write the author's go/no-go instructions; verify every command in them that can run locally does so as written

## 8. Go/no-go on 27 December (needs the author)

- [ ] 8.1 Author runs `npm run go-no-go` with their Cloudflare login; verify the report shows three consecutive hosted round trips ending in Closed, a slow customer recovering by reissue, and the free plan in use
- [x] 8.2 Verify the same report shows the official check on the hosted case site with no failures
- [ ] 8.3 Author runs steps 1 to 4 once on the hosted site with their own model key; verify the agent asks when the payment cleared, and that a reply edited to include a date changes its next question, or record this as untested
- [ ] 8.4 Write a one-page go/no-go note; verify it separates what the mock proved from what a real model did

## Workflow follow-up

- Archive the change after the author accepts the go/no-go result.
- Propose the paid model as a separate change with a cost estimate.
