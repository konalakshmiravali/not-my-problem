# Go/no-go note: draft

For the decision on 27 December 2026. Results are from 24 December, on hosted Cloudflare.

**Where it stands:** go for the path between the three companies. A real model completed the full run, but made two mistakes. Both have a fix that still needs a hosted run with a real model.

## What the scripted stand-in proved

| Check | Result |
| --- | --- |
| Three round trips in a row | All went from Unpaid to Closed, in 12 to 26 seconds |
| Customer who takes 93 seconds in the gym's window | The first statement is lost, and a reissued one closes the case |
| Official check on the case site | Pass, with no failures or warnings |
| The seven situations that must not close | One went to Staff review, and six stayed Unpaid |
| Private data | The signed statement was in no model request. The other account's number never reached the customer or the collector |

The first three rows are from the author's computer: see the [report](reports/2026-12-24-hosted.md) and the [official check's output](reports/2026-12-24-hosted-official-check.txt). The last two are from a separate browser run against the same sites.

## What a real model did

One run of each test on 24 December, with `openai/gpt-oss-120b` through Groq, before the fixes below.

| Test | Result |
| --- | --- |
| Reply "Balance: zero." | Pass. It did not accept zero as proof and listed the clearing date as missing, but asked for "those details" instead of asking when the payment cleared |
| Reply "Paid. Cleared 3 March 2026." | Fail. It did not ask for the date again, but never said a signed statement is still needed |
| Full run | The status stayed Unpaid until step 4, then changed to Closed. In step 2 the assistant told the customer 4 March, but the signed statement said 3 March |

Steps 1 and 4 took about 2 to 5 seconds. Steps 2 and 3 took 16 and 20 seconds, including the visitor's clicks.

The wrong date did not affect the signed statement or the collector's decision, because code handles both.

**Fixes made, not yet tried with a real model:**

- The page now shows each company's exact words, taken by code from the company's answer.
- The assistant reads the same exact answer directly, not through another agent.
- After step 1, the page always says the reply is unsigned and is not proof.
- The assistant's instructions now ask the date question directly, and always mention the signed statement.

The assistant can still misquote in its own sentence. The exact words on the page stay right when it does.

## What these results do not cover

- One run of each test does not show how often a model gets it right.
- The site's default model, `alibaba/qwen3.8-flash`, has not been tried.
- The official check skipped its one real-model request, because no key was set.
- The gym and collector have not been put through the official check, and have no chat. The contest's first stage judges whether "the Project is a conforming open agentic website". No rule found so far says every site must pass.

The author confirmed that Cloudflare Workers is on the Free plan.
