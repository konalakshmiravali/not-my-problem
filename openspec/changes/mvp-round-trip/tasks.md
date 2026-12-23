# Tasks

Dates follow the brief. Groups 1 to 3 are for 24 December, 4 to 6 for 25-26 December, and 7 for the 27 December decision.

## 1. Prove the hosting and runtime first

- [ ] 1.1 Create the workspace layout from design decision 1, with the runtime, build script and licence copied from commit `1dea725`; verify a test confirms the copied runtime matches the source
- [ ] 1.2 Create three bare Workers with manifests, networks, bridges and the headers in the runtime's hosting guide; verify all three serve locally on different origins and the build script accepts each site
- [ ] 1.3 Add a throwaway gym window action that returns a private marker and a throwaway collector window action that receives it; verify in a real browser that the marker arrives and is absent from every model request
- [ ] 1.4 Deploy all three with the author's Cloudflare account; verify 1.3 also works on the hosted addresses and that the account stays on the free plan
- [ ] 1.5 Run the official check on the hosted bare case site; verify the report is saved and every failure has a task or is fixed

## 2. Payment statement kit

- [ ] 2.1 Write the JSON schema and verifier; verify tests cover every scenario in the `payment-statement` spec, including wrong algorithm and wrong issuer for a key
- [ ] 2.2 Write the signer and fixture generator; verify it produces gym and closed-energy fixtures, valid and invalid, and that no private key is in the repository
- [ ] 2.3 Add the fixture test; verify every fixture gives its listed result in both Node and the Workers test environment, with the clock set far in the future
- [ ] 2.4 Write a short README for reusing the kit; verify its example runs exactly as written

## 3. Collector

- [ ] 3.1 Write the made-up situations for every row of the decision table; verify a test finds one situation per row and that collector records contain no gym-only data
- [ ] 3.2 Write the requirements list and `decide`; verify table tests cover each scenario, the rule order, and that every refusal names a published requirement
- [ ] 3.3 Run the energy fixtures through `decide`; verify the results match the gym equivalents with no change to the code
- [ ] 3.4 Add the per-case Durable Object with create, submit and status; verify tests for isolated cases, unknown cases, simultaneous duplicates, a reissued statement after closure, and a read straight after closure
- [ ] 3.5 Add the per-address creation limit and seven-day deletion; verify both with tests
- [ ] 3.6 Add the submission window and collector agent network; verify in a browser that the window shows the facts and submits, and that the agent's result omits the statement

## 4. Gym

- [ ] 4.1 Add the unsigned reply, with the default and the 280-character edit; verify tests for the default, an edited reply and an overlong one
- [ ] 4.2 Add the ownership check and signing endpoint, with the key as a Worker secret; verify tests for a right code, a wrong code, and correct facts for every situation
- [ ] 4.3 Add the gym's window with the prefilled demo code; verify in a browser that confirm, wrong code, cancel and reissue all behave as specified
- [ ] 4.4 Add the plain staff panel; verify it shows the exact question, and that a test searches every other response and public file for the other account number and finds none

## 5. Model access

- [ ] 5.1 Add the proxy with request, daily-limit and spending-cap checks ahead of a rule-based answer; verify tests show each refusal stops before `answer`, a failing check refuses, and no outside request is made
- [ ] 5.2 Set the manifest to mock mode with the visitor-key route; verify in a browser that the mock badge shows, and that after saving a dummy key no request carrying it reaches the proxy
- [ ] 5.3 Show the key field and guided run when a model fails; verify by forcing the daily limit and reading the message on the page

## 6. Customer case site

- [ ] 6.1 Add per-visitor cases, the situation picker and reset; verify in a browser that reload keeps the case, reset replaces it, and two tabs do not affect each other
- [ ] 6.2 Write the front agent and the two company agents with the field lists in design decision 6; verify a browser test records exactly the listed fields reaching each company
- [ ] 6.3 Add the four step buttons; verify each sends one message with at most one company call, and that they are disabled while a message runs
- [ ] 6.4 Add the status display, drawn only from the relayed status code; verify tests for unread closure, an agent that falsely claims closure, an unknown code and a failed read
- [ ] 6.5 Add messages for declined, cancelled and timed-out steps; verify a run held for over 90 seconds in the gym's window recovers by reissue
- [ ] 6.6 Add the labelled guided run; verify in a browser that it closes the matched case, shows a real refusal for another situation, and sends no model request
- [ ] 6.7 Add an end-to-end test of the full mocked round trip and one run for every other situation; verify final statuses match the decision table and no model request contains the statement or its signature
- [ ] 6.8 Write the root README with local run, test and deploy steps; verify them from a fresh checkout

## 7. Go/no-go on 27 December

- [ ] 7.1 Deploy all three sites and complete the matched round trip three times in a row on the hosted addresses; verify each run ends in Closed after a status read, and record the times
- [ ] 7.2 Complete one hosted run with a customer who waits over 90 seconds, then reissues; verify it ends in Closed
- [ ] 7.3 Run the official check on the hosted case site; verify it reports no failures and save the report
- [ ] 7.4 Run steps 1 to 4 once with a real model, using a key the author supplies through the page; verify the agent asks when the payment cleared, or record this as untested if no key is supplied
- [ ] 7.5 Write a one-page go/no-go note; verify it states each result above, separating what the mock proved from what a real model did

## Workflow follow-up

- Archive the change after the author accepts the go/no-go result.
- Propose the paid model as a separate change with a cost estimate.
