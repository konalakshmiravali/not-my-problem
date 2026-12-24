# Video plan

A story about one customer, shown on the live case site in about a minute and a half. The footage, zooms, captions and sound are produced by scripts. The voice must be the author's.

## Contest rules for the video

These come from search results that quote the [official rules](https://cognizant-agenticweb.devpost.com/rules). The page itself could not be opened from the cloud session, so read it once before recording.

- Shorter than two minutes. Judges need not watch past that.
- Shows the project running in a browser, with the entrant explaining it. The search results quote this as "not AI generated", so a computer voice is for drafts only.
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

## Your lines

Change any line to how you would say it. It is your explanation, so it should be your words. If you do, change `docs/video/script.json` too, so the captions match.

1. Maya left her gym and paid her last bill. $89. Done.
2. Then a letter arrives, from a company she has never heard of. It says she still owes $89.
3. She asks the gym. “Not my problem. We sold the account.”
4. She asks the collector. “Not my problem. Our file says you owe.”
5. Nobody is lying. Nobody will help.
6. The easy way out is to pay twice. And she's not alone. Being chased for money you don't owe is America's most common debt collection complaint.
7. So Maya hands it to her agent.
8. It asks the gym, and the gym says: “Balance: zero.” For a second, it sounds like it's over.
9. But zero could also mean the gym sold her debt. Her agent catches that, and asks: when did the payment clear?
10. Now the gym has to check its records and sign its name to the answer.
11. 3 March. A week before the sale. Maya finally has proof, not a promise.
12. Her agent takes it to the collector.
13. The collector doesn't have to trust Maya, or an AI. Its own code checks the gym's signature.
14. Closed.
15. Zero didn't mean paid. The signed date closed it.
16. Two companies said “not my problem”. Maya's agent got them to agree. And she didn't pay twice.

### Make it feel real

- **Use a true opening if you have one.** If this happened to you or someone you know, start with that one sentence: "This happened to my sister." Say it only if it is true.
- **Do not show a receipt.** If Maya had one, a judge would ask why she doesn't send it. She knows she paid, but only the gym's signed record is proof the collector can check.
- **Keep Maya honest.** She and both companies are made up. The opening card says "A made-up story about a real problem", and the page carries its own demo label.

### Where the real-world claim comes from

"Attempts to collect debt not owed" was the most frequent debt collection complaint to the US Consumer Financial Protection Bureau in 2025, according to [a summary of its December 2026 report](https://natlawreview.com/article/cfpb-releases-2026-fdcpa-annual-report-complaints-remain-high-bureaus-debt). Check it against the report itself before recording. A news example: a gym member who [said she had already paid was still sent to collections](https://fox17online.com/2017/06/19/problem-solved-another-ex-gym-member-refunded-plus-other-helpful-resources). Put both links in the Devpost description, not in the video.

## Record your voice

1. Sit in a quiet room with soft furnishings, about a hand's width from the microphone. A phone's voice recorder is fine.
2. Read all 16 lines in one recording. **Leave two seconds of silence between lines, and none that long inside a line.**
3. If you slip, stop, and record again. You can also record one line alone, named by its number, such as `06.m4a`.
4. Talk as if telling a friend. Slow down at line 5, and leave line 14 alone: just "Closed."

## How the video is made

The audio comes first and sets the clock, so the pictures always follow the words.

| Step | Script | What it does |
| --- | --- | --- |
| 1 | `docs/video/voice.py` | Splits the recording into lines, evens the loudness, and times the captions. Lines without a recording get a draft voice |
| 2 | `docs/video/capture.mjs` | Runs the opening card and the live site in a real Chrome window, in time with the audio. It marks loading waits to cut |
| 3 | `docs/video/render.py` | Cuts the waits, then adds zooms, the pointer, captions, two quiet sound effects and even loudness |

- Only loading waits are cut. What a company or the agent says is never sped up or changed.
- A draft voice puts "DRAFT VOICE" on the picture and `-DRAFT` in the file name, so it cannot be submitted by mistake.
- The final take needs a real model, because the scripted one shows a "MOCK LLM" label. The key is added before recording starts, and never appears.
- The recordings and the video are not kept in the repository.

## Check the video

- [ ] Under two minutes. The voice script warns above 1:58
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
| By 5 January | Voice recorded |
| 6 to 7 January | Final take with a real model. One outside person watches and says what they understood |
| 8 January | Upload |
| 9 January | Submit |
| 10 January | Spare day |
| 11 January, 9:30 pm IST | Deadline |
