# Proposal

## Why

The case page looks like a four-step form with a chatbot attached. The numbered buttons make the assistant look unnecessary, and nothing shows that the gym and the collector have agents of their own.

## What Changes

- **The chat is the product.** It fills the first screen. A line of context and the collector's status sit above it.
- **One suggested message at a time.** It shows the exact message it will send, and fits this point in the conversation. Earlier messages can be sent again, and visitors can type their own.
- **The agents' conversation is visible.** Each time a company's agent is asked something, the chat shows the question and that company's exact words.
- **The story controls move below the chat**, folded: the gym's reply, the situation, a new case and the guided run.
- **BREAKING:** the side-by-side company records and the numbered step bar are removed.

### Not in this change

- Agent instructions, agent files, published questions or the four suggested messages. The 19 of 20 reply score stays valid.
- The gym and collector sites.

## Capabilities

### Modified Capabilities

- `customer-case-journey`: how the visitor moves through the case, and how the companies' answers and status are shown.
- `assistant-model-access`: what the scripted stand-in says to a message it does not know.

## Impact

- **Code:** the case page, its drawing code and wording, the test visitor, and browser tests.
- **Deployment:** the case site needs redeploying. The video is recorded on it.
- **Cost:** none. No real-model request is needed.
