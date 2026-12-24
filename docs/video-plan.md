# Video plan

One take of the live case site, about 1 minute 48 seconds long, explained by the author in their own voice.

## Contest rules for the video

These come from search results that quote the [official rules](https://cognizant-agenticweb.devpost.com/rules). The page itself could not be opened from the cloud session, so read it once before recording.

- Shorter than two minutes. Judges need not watch past that.
- Shows the project running in a browser, with the entrant explaining it. Do not use an AI voice.
- Public on YouTube.
- No third-party trademarks or copyrighted music without permission.

## The one thing to remember

**"Zero didn't mean paid."** Two companies contradict each other, and one changes its record because of the other's proof. Do not lead with signatures, windows or permission cards: other entries already show those.

## Script and shots

Say it in your own words. The lines set the length and the order.

| Time | On screen | Say |
| --- | --- | --- |
| 0:00 to 0:15 | Top of the case page: both records and the red UNPAID stamp. Point at each "Not my problem" line as you say it | She paid her last gym bill on 3 March. A week later, the gym sold her debt anyway. Now a collector wants 89 dollars. The gym says: not my problem. The collector says: not my problem. |
| 0:15 to 0:29 | Same view. Rest the pointer on the empty statement slip | The gym can prove she paid, but it sold the account. The collector can close it, but it has no proof. She is the only link, so her agent does the work. |
| 0:29 to 0:52 | Press **step 1**, then **Allow**. Stay on the chat until the agent's reply is readable | Her agent asks the gym, once she allows it. The gym says: "Balance: zero." Sounds settled. But zero could mean she paid, or that the gym sold the debt. So the agent asks: when did the payment clear? |
| 0:52 to 1:14 | Press **step 2**, **Allow**, then open the gym's window. Confirm there. Point at the exact words in the step bar | The gym opens its own window to check it's her. Then it signs what its records show: cleared on 3 March, before the sale. That signed statement stays private. The AI model never sees it. |
| 1:14 to 1:30 | Press **step 3**, **Allow**, then open the collector's window. Send | Now it goes to the collector. The collector's own code checks the signature and applies its published rules. The AI explains. It never decides. |
| 1:30 to 1:40 | Press **step 4**. Hold on the stamp as it turns to CLOSED | And only a fresh read of the collector's record counts. Closed. Zero didn't mean paid. The signed date closed it. |
| 1:40 to 1:48 | Stay on both records and the closing line | Three separate websites, no shared database, and a customer who only had to explain once. |

If the repository is public by then, you can end instead with: "Three separate websites, and a payment statement format anyone can reuse."

## Before recording

1. **Use a real model.** The scripted answers show a "MOCK LLM" label, and the agent's question is the point of the video. Prefer `openai/gpt-oss-120b`, which scored 19 of 20, or the site's default model if it passes the test below.
2. **Add the key before you start recording, and never open the settings on camera.** They show provider names and your saved setup.
3. Use a new Chrome window with no other tabs, no bookmarks bar and no extensions showing. Turn notifications off.
4. Keep zoom at 100%, and make the window big enough to show both records and the step bar together.
5. Press **Start a new case** with "Paid before the sale", and leave the gym's reply as "Balance: zero."
6. Rehearse twice with the scripted answers, which are free, before adding the key. **Rehearse in another Chrome profile**, so the real one stays ready.

## Recording on a Mac

- Press Shift, Command and 5. Choose **Record Selected Portion** and turn your microphone on under **Options**. Do not record one window only: the companies' windows would be missing.
- Open each company's window once first, so you can include its place in the selected area.
- After pressing a step, finish it within 90 seconds. If step 2 fails, run it again.
- If the agent's reply is weak or wrong, start a new case and record again. Do not mix scripted answers into a real run.
- Cutting out waiting time is fine. Do not speed up or change what a company or the agent says.

## Check the video

- [ ] Under two minutes. Aim for 1:48 or less
- [ ] No key, email address, other tab, provider logo or music
- [ ] The gym's reply, the agent's question and the stamp changing can all be read on a phone
- [ ] Your voice is clear, and English captions are corrected on YouTube
- [ ] Set to **Public**, and it plays in a private window

## Before submitting

- [ ] **Test the site's default model once.** The judges' check sends one real request, and the site's default is `alibaba/qwen3.8-flash` on Otari, which has never been tried. The contest offers free Otari credits to the first 100 registrants, so this may cost nothing
- [ ] Decide whether to make the repository public. The rules reportedly count shared tools towards Potential Impact, but it has no license yet, and `concepts_brief.md` holds frank review notes
- [ ] Description, screenshots and the case site's address
- [ ] Open the Devpost form early. One summary says it asks for an Otari account email

## Dates

| Date | Finish |
| --- | --- |
| By 3 January | Default model tested, phone tried, rules page read |
| 5 January | Feature freeze |
| 6 to 7 January | Rehearse with the scripted answers. One outside person watches and says what they understood |
| 8 January | Record and upload |
| 9 January | Submit |
| 10 January | Spare day |
| 11 January, 9:30 pm IST | Deadline |
