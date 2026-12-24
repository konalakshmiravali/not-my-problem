# Go/no-go note: draft

For the decision on 27 December 2026. Results are from 24 December, on hosted Cloudflare.

**Where it stands:** go for the path between the three companies. The agent's reasoning is not yet tested with a real model.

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

Not tested yet. To fill in:

- After "Balance: zero.", did the agent ask when the payment cleared?
- After "Paid. Cleared 3 March 2026.", did it stop asking for the date and still want a signed statement?
- Which model was used, and how long did each step take?

## What these results do not cover

- The official check skipped its one real-model request, because no key was set.
- The official check did not contact the gym or the collector. The round trips cover that.
- The gym and collector have not been put through the official check, and have no chat. The contest rules must say whether they need to pass.
- The Cloudflare plan in use has not been confirmed as the free one.
