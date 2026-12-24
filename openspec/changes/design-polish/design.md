# Design

## Context

The runtime draws the chat and is not changed. Its colours and sizes can be set from the page. Tests and the reply evaluation use the page's element ids and `data-step` buttons, so those stay.

## Decisions

1. **The step bar sticks to both edges.** It rests at the bottom of the screen until the visitor reaches it, then at the top while they use the chat. The next step is therefore always visible, with one set of buttons.
2. **The page works out the next step from what has happened**, not from a counter: whether a statement is held, and which steps succeeded. "New chat" clears the statement, so step 2 becomes next again.
3. **Only `drawStatus` writes the stamp.** The step bar repeats the same status from the same function.
4. **"Zero didn't mean paid."** appears only on a closed case where the gym's reply on this page was "Balance: zero."
5. **System fonts.** Georgia, or the device's own serif font. Nothing is downloaded.
6. **The signed statement in the chat is shortened by height only**, so the whole text can still be scrolled and copied.
7. **The shared window sets the phone viewport**, because the runtime's bridge page has none. Its buttons stick to the bottom, so long facts cannot hide them.

## Risks / Trade-offs

- **A sticky bar takes space on phones.** → On narrow screens only the next step keeps its full label.
- **The stamp can suggest a decision made by the page.** → It shows the time of the collector's record it was read from.
