# Proposal

## Why

The case page looks like a four-step form with a chatbot attached. The numbered buttons make the assistant look unnecessary, and nothing shows that the gym and the collector have agents of their own.

## What Changes

- **The chat is the product.** It fills the first screen. A line of context and the collector's status sit above it.
- **One suggested message at a time.** It shows the exact message it will send, and fits this point in the conversation. Earlier messages can be sent again, and visitors can type their own.
- **Three websites, not one chatbot.** A strip shows Maya's assistant between the two companies' agents, with their web addresses, and lights up while a company is contacted.
- **Answers arrive as letters.** Each letter names the company and its agent's address, repeats the question, and gives the company's exact words. A signed answer carries a seal. A decision says that the collector's server checked the signature.
- **The company sites say that they publish an agent**, with its address and files.
- **The story controls move below the chat**, folded: the gym's reply, the situation, a new case and the guided run.
- **BREAKING:** the side-by-side company records and the numbered step bar are removed.

### Not in this change

- Agent instructions, agent files, published questions or the four suggested messages. The 19 of 20 reply score stays valid.
- A chat on the gym and collector sites. Their windows stay as they are.

## Capabilities

### Modified Capabilities

- `customer-case-journey`: how the visitor moves through the case, and how the companies' answers and status are shown.
- `assistant-model-access`: what the scripted stand-in says to a message it does not know.

## Impact

- **Code:** the case page, its drawing code and wording, the two company pages, the test visitor, and browser tests.
- **Deployment:** all three sites need redeploying. The video is recorded on them.
- **Cost:** none. No real-model request is needed.
