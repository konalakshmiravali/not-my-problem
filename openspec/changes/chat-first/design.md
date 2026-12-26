# Design

## Context

The runtime draws the chat and is not changed. The page adds its own elements inside the chat, which the runtime allows because it only ever appends messages, and removes everything but the greeting on "New chat".

## Decisions

1. **The first screen is one column as tall as the window**: context, the three websites with the status, chat, suggestion, typing box. The context line folds away on small screens once the conversation starts.
2. **A typed message that matches a suggestion runs as that suggestion.** It gets the same checks, whichever way it is sent. Other typed messages go straight to the assistant.
3. **After any other typed message, the page looks at what happened.** A company's answer moves the suggestion on. If the assistant read the case, the page makes its own fresh read of the collector's record, so only code draws the status.
4. **Letters come from the trace and the action result, not from any agent's text.** The question is the request the runtime sent to the partner's agent. The answer is what the company's own site returned.
5. **The letter is placed before the assistant's reply**, so the conversation reads in the order it happened.
6. **Permission cards shrink once answered**, because the letter repeats the question.
7. **"Checked the signature" follows the collector's own result.** The line appears only when that result says the statement was accepted, which its code sets after verifying the signature.
8. **The kit's engine stays, and its look goes.** Its class names and variables are styled, and its badge, developer button and action list move below the chat. The vendored files are not edited.
9. **In the guided run, the kit's question about opening a company's window moves to the guided log**, because the chat is hidden.

## Risks / Trade-offs

- **A visitor may not notice the story controls.** → They are named "Try another story", and the scripted answer to an edited reply still points to a real model.
- **The page's letters depend on the runtime's chat element.** → The runtime is pinned and checksum-tested, and browser tests cover the letters.
