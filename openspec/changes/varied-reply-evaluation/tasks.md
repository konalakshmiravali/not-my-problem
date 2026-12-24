# Tasks

## 1. The assistant's question

- [ ] 1.1 Add the four questions to the collector's published requirements; verify exactly four are published, all different, and that every decision test still passes unchanged
- [ ] 1.2 Update the case agent's instructions to choose one published question or none, and to explain a zero balance only when the gym mentions one; verify the build's agent checks and the official check pass locally
- [ ] 1.3 Keep the scripted stand-in's answers working; verify the existing browser tests pass, including the default "When did the payment clear?"

## 2. Replies and checks

- [ ] 2.1 Add the practice and scored replies from the design; verify by test the counts, no overlap, the length limit, valid expected questions, and that no scored reply is in the agent's instructions
- [ ] 2.2 Write the answer checks; verify by test a right answer, a wrong question, two questions, a missing quote, a missing signed statement, a changed date in three date styles, and words marked for a person

## 3. The evaluation command

- [ ] 3.1 Add `npm run eval:replies` with `--set`, `--provider`, `--model`, `--subdomain`, `--tokens-per-minute` and `--confirm`; verify against a fake provider that a full run scores correctly
- [ ] 3.2 Refuse to run without a key, and check every request went to the chosen provider; verify the scripted stand-in cannot be scored, and the key is in no output or file
- [ ] 3.3 Pace, save and resume; verify with refusals after 12 replies that the next run asks only 8, and that changed instructions start a new run
- [ ] 3.4 Write the report; verify it shows a pass, a fail, an unfinished run and a false closure correctly
- [ ] 3.5 Add a short guide to the README; verify its commands from a fresh checkout

## 4. Real-model run (needs the author's key and agreement)

- [ ] 4.1 Run the practice set; adjust instructions if needed and repeat until all 8 pass
- [ ] 4.2 Run the scored set once; verify at least 18 of 20 pass and the author confirms no answer calls the debt closed
- [ ] 4.3 Redeploy the collector and case site; verify the go/no-go run passes and three practice replies behave the same on the hosted site

## Workflow follow-up

- Record the score in `docs/` with the full report.
- Next change: a paid model for visitors, starting with a cost estimate.
