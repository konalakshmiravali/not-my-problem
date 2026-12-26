# Video plan

A story about one customer, shown on the live case site in about one minute and forty-five seconds. The footage, zooms, captions and sound are produced by scripts. The voice must be the author's.

## Contest rules for the video

These come from search results that quote the [official rules](https://cognizant-agenticweb.devpost.com/rules). The page itself could not be opened from the cloud session, so read it once before recording.

- Shorter than two minutes. Judges need not watch past that.
- Shows the project running in a browser, with the entrant explaining it. The search results quote this as "not AI generated", so a computer voice is for drafts only.
- Public on YouTube.
- No third-party trademarks or copyrighted music without permission.

## The story

**The message for judges:** connecting an AI to two companies isn't enough, because they still don't trust each other. One company's agent gives proof that the other can check, so the customer isn't stuck in the middle.

1. **Stuck.** Maya paid, and is being chased anyway. Each company says it isn't their problem.
2. **Three websites.** The gym and the collector each publish an agent on their own site. The video shows all three.
3. **False hope.** "Balance: zero" sounds like the end of it. Her assistant sees that it isn't.
4. **Proof.** The gym's own server signs the date. The collector's own server checks the signature. These are the two biggest moments.
5. **Relief.** The red UNPAID stamp turns to CLOSED.

Do not say that ChatGPT could never connect to companies like these. It could, if they offered something to connect to.

## Your lines

Change any line to how you would say it. It is your explanation, so it should be your words. If you do, change `docs/video/script.json` too, so the captions match. Every line should make sense to someone who cannot see the screen, and should say who is speaking.

1. Maya left her gym and paid her last bill, eighty-nine dollars.
2. Then a debt collector she had never heard of said she still owed it.
3. The gym told her it wasn't their problem, because they had sold her account.
4. The collector told her it wasn't their problem either, because their file said she hadn't paid.
5. And Maya is not alone. Being chased for money they don't owe is the top complaint Americans make about debt collectors.
6. Let's see how we can solve this.
7. On the open agentic web, a company can publish its own AI agent on its own website.
8. So we built three sites.
9. One for the gym, one for the collector, and one for Maya.
10. Maya's assistant goes to the gym's website, and asks the gym's agent about her account.
11. The gym's agent answers that her balance is zero.
12. That sounds like good news, but it could also mean the gym sold her debt. So her assistant raises the question that matters. When did her payment clear?
13. Now the gym's own server checks its records, and signs the answer.
14. Her payment cleared on the third of March, a week before the gym sold her account.
15. Her assistant takes that signed proof to the collector's agent, on the collector's website.
16. The collector doesn't have to trust Maya, or any AI. Its own server checks the gym's signature and the dates.
17. And the debt is closed.
18. A zero balance never proved that Maya had paid. The signed date did.
19. Two companies that don't trust each other settled it through their agents, with proof.
20. Maya didn't pay twice. And all this done with no hassle, using open agentic web.

### Make it feel real

- **Use a true opening if you have one.** If this happened to you or someone you know, start with that one sentence: "This happened to my sister." Say it only if it is true.
- **Do not show a receipt.** If Maya had one, a judge would ask why she doesn't send it. She knows she paid, but only the gym's signed record is proof the collector can check.
- **Keep Maya honest.** She and both companies are made up. The first scenes say "A made-up story about a real problem", and the page carries its own demo label.

### Where the real-world claim comes from

"Attempts to collect debt not owed" was the most frequent debt collection complaint to the US Consumer Financial Protection Bureau in 2025, according to [a summary of its December 2026 report](https://natlawreview.com/article/cfpb-releases-2026-fdcpa-annual-report-complaints-remain-high-bureaus-debt). Check it against the report itself before recording. A news example: a gym member who [said she had already paid was still sent to collections](https://fox17online.com/2017/06/19/problem-solved-another-ex-gym-member-refunded-plus-other-helpful-resources). Put both links in the Devpost description, not in the video.

## Record your voice

1. Sit in a quiet room with soft furnishings, about a hand's width from the microphone. A phone's voice recorder is fine.
2. Read all 20 lines in one recording. **Leave a clear pause, about one second, after every line.** The voice script finds the lines by comparing the pauses with the length of each text, and shortens any longer silence inside a line.
3. Read at your normal talking speed. A slow reading goes over two minutes. The recording should be about two minutes long.
4. If you slip, record that line alone and name it by its number, such as `06.m4a`. It replaces the line in the long recording.
5. Talk as if telling a friend. Slow down a little at line 12.

## How the video is made

The audio comes first and sets the clock, so the pictures always follow the words.

| Step | Script | What it does |
| --- | --- | --- |
| 1 | `docs/video/voice.py` | Splits the recording into lines, evens the loudness, and times the captions. Lines without a recording get a draft voice |
| 2 | `docs/video/capture.mjs` | Runs the story scenes and the live sites in a real Chrome window, in time with the audio. It marks loading waits to cut |
| 3 | `docs/video/render.py` | Cuts the waits, then adds zooms, the pointer, captions, two quiet sound effects and even loudness |

- Only loading waits are cut. What a company or the agent says is never sped up or changed.
- A video with a computer voice says "DRAFT VOICE" on the picture and in the file name. One without the real model says "REHEARSAL". Neither can be submitted by mistake.
- The final take needs a real model, because the scripted one shows a "MOCK LLM" label. The key is added before recording starts, and never appears.
- **Rehearse for free first.** `NMP_TAKE=normal`, `long`, `short` or `fail` plays the whole case on the live sites with a stand-in for the AI provider, so no request leaves the browser. `NMP_TAKE=real` is needed for a paid take. That take stops at the first request that fails, and never makes more than 40. A request refused as "too many" runs no model, so it is sent again after a wait. Behind a proxy, add `NODE_USE_ENV_PROXY=1`.
- **The final take is done.** Recorded on 26 December 2026 on the live sites, in one take: 24 requests, all answered by the real model, ending in Closed. The file is with the author, not in the repository.
- Run nothing else during the real take. Two recordings at once slow this machine down.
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
- [ ] Description, screenshots and the case site's address. The text is ready in [submission.md](submission.md)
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
