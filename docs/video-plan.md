# Video plan

A story about one customer, shown on the live case site in about 1 minute 52 seconds and told by the author in their own voice.

## Contest rules for the video

These come from search results that quote the [official rules](https://cognizant-agenticweb.devpost.com/rules). The page itself could not be opened from the cloud session, so read it once before recording.

- Shorter than two minutes. Judges need not watch past that.
- Shows the project running in a browser, with the entrant explaining it. Do not use an AI voice.
- Public on YouTube.
- No third-party trademarks or copyrighted music without permission.

## The story

One person, Maya, has done nothing wrong and is stuck between two companies. The viewer should feel four things in order:

1. **Unfair.** She paid, and is being chased anyway.
2. **Stuck.** Each company sends her to the other. Paying twice looks like the easy way out.
3. **False hope.** "Balance: zero" sounds like the end of it. Her agent sees that it isn't.
4. **Relief.** The red UNPAID stamp turns to CLOSED.

The product appears only when Maya needs it. Talk about Maya, not features: signatures, private data and permission are each mentioned once, as something that helps her.

**The line to remember: "Zero didn't mean paid."**

## Script and shots

Say it in your own words, as if telling a friend what happened to Maya. The lines set the length and the order.

| Time | On screen | Say |
| --- | --- | --- |
| 0:00 to 0:14 | [Opening card](video/opening.html): Maya's to-do note, with her last bill ticked off. Press **Space** as you say "Then a letter arrives": the collector's letter slides in. Press **Space** again to go to the case page | Maya left her gym and paid her last bill. 89 dollars. Done. Then a letter arrives, from a company she has never heard of. It says she still owes 89 dollars. |
| 0:14 to 0:28 | Case page: both records. Point at each "Not my problem" line | She asks the gym. "Not my problem. We sold the account." She asks the collector. "Not my problem. Our file says you owe." Nobody is lying. Nobody will help. |
| 0:28 to 0:40 | Same view. Rest on the red UNPAID stamp | The easy way out is to pay twice. And she's not alone: being chased for money you don't owe is America's most common debt collection complaint. |
| 0:40 to 1:02 | Press **step 1**, then **Allow**. Stay on the chat until the agent's reply is readable | So Maya hands it to her agent. It asks the gym, and the gym says: "Balance: zero." For a second, it sounds like it's over. But zero could also mean the gym sold her debt. Her agent catches that, and asks: when did the payment clear? |
| 1:02 to 1:20 | Press **step 2**, **Allow**, then open the gym's window. Confirm there. Point at the exact words in the step bar | Now the gym has to check its records and sign its name to the answer. 3 March. A week before the sale. Maya finally has proof, not a promise. |
| 1:20 to 1:34 | Press **step 3**, **Allow**, then open the collector's window. Send | Her agent takes it to the collector. The collector doesn't have to trust Maya, or an AI. Its own code checks the gym's signature. |
| 1:34 to 1:43 | Press **step 4**. Hold on the stamp as it turns to CLOSED. **Stop talking for a second** | Closed. Zero didn't mean paid. The signed date closed it. |
| 1:43 to 1:52 | Stay on both records and the closing line | Two companies said "not my problem". Maya's agent got them to agree, and she didn't pay twice. |

### Make it feel real

- **Use a true opening if you have one.** If this happened to you or someone you know, start with that one sentence: "This happened to my sister." Say it only if it is true.
- **Slow down twice:** after "Nobody will help", and when the stamp changes.
- **Do not show a receipt.** If Maya had one, a judge would ask why she doesn't send it. She knows she paid, but only the gym's signed record is proof the collector can check.
- **Keep Maya honest.** She and both companies are made up. The opening card says "A made-up story about a real problem", and the page carries its own demo label.

### Where the real-world claim comes from

"Attempts to collect debt not owed" was the most frequent debt collection complaint to the US Consumer Financial Protection Bureau in 2025, according to [a summary of its December 2026 report](https://natlawreview.com/article/cfpb-releases-2026-fdcpa-annual-report-complaints-remain-high-bureaus-debt). Check it against the report itself before recording. A news example: a gym member who [said she had already paid was still sent to collections](https://fox17online.com/2017/06/19/problem-solved-another-ex-gym-member-refunded-plus-other-helpful-resources). Put both links in the Devpost description, not in the video.

## Before recording

1. **Open the opening card** by dragging `docs/video/opening.html` into the Chrome window you will record. Space or a click moves on, and R starts again. It then opens the live case site, so everything fits in one take. **Use a new tab for every take:** a tab remembers its case, so the old one could open already Closed. It is not part of the sites.
2. **Use a real model.** The scripted answers show a "MOCK LLM" label, and the agent's question is the point of the video. Prefer `openai/gpt-oss-120b`, which scored 19 of 20, or the site's default model if it passes the test below.
3. **Add the key before you start recording, and never open the settings on camera.** They show provider names and your saved setup.
4. Use a new Chrome window with no other tabs, no bookmarks bar and no extensions showing. Turn notifications off.
5. Keep zoom at 100%, and make the window big enough to show both records and the step bar together.
6. Check that the case page says "She paid", which means the usual situation, and leave the gym's reply as "Balance: zero."
7. Rehearse twice with the scripted answers, which are free, before adding the key. **Rehearse in another Chrome profile**, so the real one stays ready.

## Recording on a Mac

- Press Shift, Command and 5. Choose **Record Selected Portion** and turn your microphone on under **Options**. Do not record one window only: the companies' windows would be missing.
- Open each company's window once first, so you can include its place in the selected area.
- After pressing a step, finish it within 90 seconds. If step 2 fails, run it again.
- If the agent's reply is weak or wrong, start a new case and record again. Do not mix scripted answers into a real run.
- Cutting out waiting time is fine. Do not speed up or change what a company or the agent says.

## Check the video

- [ ] Under two minutes. Aim for 1:52 or less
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
