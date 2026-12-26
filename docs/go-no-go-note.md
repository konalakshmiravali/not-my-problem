# Go/no-go note

For the decision on 27 December 2026. Results are from 24 December, on hosted Cloudflare.

**Recommendation: go.** The path between the three companies works on hosted Cloudflare, and a real model passed all three tests after two fixes. The author decided **go** on 24 December 2026.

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

### First run, before the fixes

One run of each test on 24 December, with `openai/gpt-oss-120b` through Groq.

| Test | Result |
| --- | --- |
| Reply "Balance: zero." | Pass. It did not accept zero as proof and listed the clearing date as missing, but asked for "those details" instead of asking when the payment cleared |
| Reply "Paid. Cleared 3 March 2026." | Fail. It did not ask for the date again, but never said a signed statement is still needed |
| Full run | The status stayed Unpaid until step 4, then changed to Closed. In step 2 the assistant told the customer 4 March, but the signed statement said 3 March |

Steps 1 and 4 took about 2 to 5 seconds. Steps 2 and 3 took 16 and 20 seconds, including the visitor's clicks.

The wrong date did not affect the signed statement or the collector's decision, because code handles both.

### Fixes

- The page now shows each company's exact words, taken by code from the company's answer.
- The assistant reads the same exact answer directly, not through another agent.
- After step 1, the page always says the reply is unsigned and is not proof.
- The assistant's instructions now ask the date question directly, and always mention the signed statement.

The assistant can still misquote in its own sentence. The exact words on the page stay right when it does.

### Second run, on the redeployed site

The report did not name the model. Every date, amount and code in the replies matched the company's exact words.

| Test | Result |
| --- | --- |
| Reply "Balance: zero." | Pass. It asked "When did the payment clear?" |
| Reply "Paid. Cleared 3 March 2026." | Pass. It did not ask for the date, and said a signed statement is still needed |
| Full run | Pass. The status stayed Unpaid until step 4, then changed to Closed |

Replies to steps 1 and 4 took about 2 to 5 seconds. Steps 2 and 3 took 16 and 24 seconds, including the visitor's clicks.

Two things to follow up:

- Step 2 worked on the third try. The report does not say why the first two did not.
- In the second test, the assistant added that "a zero balance could be from the sale", although the gym had not mentioned a zero balance.

## What these results do not cover

- One passing run of each test does not show how often a model gets it right. The later varied-reply evaluation did: 19 of 20 with `openai/gpt-oss-120b`, on a local build with the same instructions.
- The five scripted checks in the first table ran before the fixes. After the fixes and the new design, the go/no-go run passed again on the redeployed sites: see the [report](reports/2026-12-24-hosted-design.md) and the [official check's output](reports/2026-12-24-hosted-design-official-check.txt).
- The site's default model, `alibaba/qwen3.8-flash`, has not been tried.
- The official check skipped its one real-model request, because no key was set.
- The gym and collector have not been put through the official check, and have no chat. The contest's first stage judges whether "the Project is a conforming open agentic website". No rule found so far says every site must pass.

The author confirmed that Cloudflare Workers is on the Free plan.
