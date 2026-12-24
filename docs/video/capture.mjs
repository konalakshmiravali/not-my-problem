// Step 2. Records the opening card and the live case site in a real Chrome window, in time
// with the narration. Needs Linux with Xvfb, openbox and ffmpeg.
//
//   node docs/video/capture.mjs OUT
//
// The audio sets the clock. Loading waits are marked and cut out later, so the footage
// always lines up with the words. NMP_MODEL_KEY (with NMP_MODEL and NMP_ROUTER) runs a real
// model. The key is added before recording starts and never appears in the footage.
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { CHROME, Visitor } from "../../scripts/lib/visitor.js";

const OUT = path.resolve(process.argv[2]);
const SITE = "https://nmp-case.konalakshmiravali.workers.dev/";
const SCREEN = { width: 1600, height: 800, scale: 2 };
const DISPLAY = ":77";
const { lines, length } = JSON.parse(await readFile(path.join(OUT, "timeline.json"), "utf8"));
const line = (id) => lines.find((one) => one.id === id);
const caption = (id, n) => line(id).captions[n].at;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));

const started = [];
const run = (command, args, stdio = "ignore") => {
  const child = spawn(command, args, { env: { ...process.env, DISPLAY }, stdio });
  started.push(child);
  return child;
};

const log = { cuts: [], views: [], cursor: [], clicks: [], sounds: [] };
let zero = 0;
let removed = 0;
const now = () => (Date.now() - zero) / 1000 - removed;
const cutOut = (from, to) => { log.cuts.push([from / 1000, to / 1000]); removed += (to - from) / 1000; };
// Waits for a moment in the finished video. If the site was slow, the delay is cut out.
const at = async (moment) => {
  const late = now() - moment;
  if (late > 0.02) cutOut(Date.now() - late * 1000, Date.now());
  await sleep(-late * 1000);
};
const wait = async (work, settle = 350) => {
  const from = Date.now();
  await work();
  await sleep(settle);
  cutOut(from, Date.now());
};

// Where an element is on the screen, in CSS pixels.
const place = async (page, selector) => {
  const target = page.locator(selector).last();
  const box = await target.boundingBox();
  const frame = await page.evaluate(() => ({ x: screenX + (outerWidth - innerWidth) / 2, y: screenY + outerHeight - innerHeight - (outerWidth - innerWidth) / 2 }));
  return { x: box.x + frame.x, y: box.y + frame.y, w: box.width, h: box.height };
};
const around = (...boxes) => {
  const x = Math.min(...boxes.map((one) => one.x));
  const y = Math.min(...boxes.map((one) => one.y));
  return { x, y, w: Math.max(...boxes.map((one) => one.x + one.w)) - x, h: Math.max(...boxes.map((one) => one.y + one.h)) - y };
};
const look = (box, { pad = 40, ease = 0.9, when = now() } = {}) => log.views.push({ at: when, ease, box: { x: box.x - pad, y: box.y - pad, w: box.w + 2 * pad, h: box.h + 2 * pad } });
const WHOLE = { x: 0, y: 0, w: SCREEN.width, h: SCREEN.height };
const press = async (page, selector, moment) => {
  const box = await place(page, selector);
  const spot = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  log.cursor.push({ at: moment, ...spot });
  await at(moment);
  log.clicks.push({ at: now(), ...spot });
  await sleep(90);
  await page.locator(selector).last().click({ noWaitAfter: true });
};

const profile = await mkdtemp(path.join(tmpdir(), "nmp-video-"));
let context;
try {
  run("Xvfb", [DISPLAY, "-screen", "0", `${SCREEN.width * SCREEN.scale}x${SCREEN.height * SCREEN.scale}x24`, "-nocursor"]);
  await sleep(700);
  run("openbox", []);
  await sleep(400);
  context = await chromium.launchPersistentContext(profile, {
    executablePath: CHROME, headless: false, viewport: null, ignoreDefaultArgs: ["--enable-automation"], env: { ...process.env, DISPLAY },
    args: ["--test-type", `--force-device-scale-factor=${SCREEN.scale}`, "--window-position=0,0", `--window-size=${SCREEN.width},${SCREEN.height}`, "--no-first-run", "--disable-background-networking"],
  });
  context.setDefaultTimeout(60_000);
  const page = context.pages()[0];
  const visitor = Object.assign(new Visitor(), { context, page, errors: [] });
  context.on("weberror", (error) => visitor.errors.push(error.error().message));

  // Off camera: load the site once, so that it opens quickly, and add the key if there is one.
  await page.goto(SITE);
  await visitor.ready();
  const { NMP_MODEL_KEY: key, NMP_MODEL: model, NMP_ROUTER: router } = process.env;
  if (key) {
    const problem = await visitor.useModel({ key, model, router });
    if (problem) throw new Error(`The model was not used: ${problem}`);
  }
  await page.goto(pathToFileURL(path.resolve("docs/video/opening.html")).href);
  await sleep(500);

  const recorder = run("ffmpeg", ["-y", "-hide_banner", "-f", "x11grab", "-framerate", "30", "-video_size", `${SCREEN.width * SCREEN.scale}x${SCREEN.height * SCREEN.scale}`, "-draw_mouse", "0", "-i", DISPLAY, "-c:v", "libx264", "-preset", "ultrafast", "-crf", "12", "-pix_fmt", "yuv420p", path.join(OUT, "capture.mkv")], ["pipe", "ignore", "pipe"]);
  let said = "";
  recorder.stderr.on("data", (data) => { said += data; });
  while (!/frame=\s*[1-9]/.test(said)) await sleep(50);
  log.recordingStarted = Number(said.match(/start: ([\d.]+)/)[1]);

  zero = Date.now();
  log.zero = zero / 1000;
  const card = await place(page, "body");
  look({ x: card.x + card.w / 2 - card.h, y: card.y, w: card.h * 2, h: card.h }, { pad: 0, ease: 0 });

  await at(caption("02", 0) + 0.55);
  log.sounds.push({ at: now(), name: "paper" });
  await page.keyboard.press("Space");
  await at(line("02").end + 0.45);
  await page.keyboard.press("Space");
  await sleep(420);
  await wait(async () => {
    await page.waitForURL(SITE);
    await visitor.ready();
    await page.mouse.click(8, 300); // takes the focus out of the address bar
  });
  const [gym, collector, records] = [await place(page, ".record.gym"), await place(page, ".record.collector"), await place(page, "#records")];
  look(WHOLE, { ease: 0, when: line("02").end + 0.87 });

  // Stuck between two companies.
  look(gym, { when: line("03").start + 0.2 });
  look(collector, { when: line("04").start - 0.35 });
  look(records, { pad: 24, when: line("05").start - 0.3, ease: 1.1 });
  look(collector, { pad: 24, when: line("06").start - 0.2, ease: 3 });
  look(WHOLE, { when: line("07").start - 0.7, ease: 1 });

  // The company's exact words are the left part of the step bar's last row.
  const exactWords = async () => {
    const [bar, words] = [await place(page, ".step-bar"), await place(page, "#notice")];
    return { x: words.x, y: bar.y, w: 760, h: bar.h + 60 };
  };

  // Step 1: the gym's unsigned reply.
  log.cursor.push({ at: line("07").start - 0.6, x: 1240, y: 640 });
  await press(page, '[data-step="1"]', line("07").start + 0.95);
  await sleep(250);
  const allow = '.ns-consent button[data-d="allow"]';
  await wait(() => page.locator(allow).last().waitFor());
  look(around(await place(page, ".ns-consent"), await place(page, ".step-bar")), { pad: 20, ease: 0.8 });
  await press(page, allow, line("08").start + 0.75);
  await sleep(250);
  await wait(() => visitor.ready());
  look(await exactWords(), { ease: 0.7 });
  look(await place(page, "#ns-msgs .ns-msg.bot:not(.ns-consent)"), { pad: 60, when: line("09").start - 0.2, ease: 1.2 });
  look(around(await place(page, "#ns-msgs .ns-msg.bot:not(.ns-consent)"), await place(page, ".step-bar")), { pad: 14, when: line("09").end + 0.1, ease: 0.6 });

  // A company's own window, in the middle of the screen.
  const companyWindow = async (step, moment) => {
    await press(page, `[data-step="${step}"]`, moment);
    await sleep(200);
    await wait(() => page.locator(allow).last().waitFor());
    look(WHOLE, { ease: 0.7 });
    await press(page, allow, moment + 1.0);
    await sleep(150);
    const open = '.ns-action-window button[data-d="open"]';
    await wait(() => page.locator(open).last().waitFor());
    const opening = context.waitForEvent("page");
    await press(page, open, moment + 2.0);
    let popup;
    await wait(async () => {
      popup = await opening;
      await popup.waitForSelector("#confirm");
      const session = await context.newCDPSession(popup);
      const { windowId } = await session.send("Browser.getWindowForTarget");
      await session.send("Browser.setWindowBounds", { windowId, bounds: { left: 450, top: 40, width: 700, height: 700 } });
      await popup.waitForFunction(() => [...document.querySelectorAll("link")].every((link) => link.sheet));
      await sleep(300);
    });
    const frame = await popup.evaluate(() => ({ x: screenX, y: screenY, w: outerWidth, h: outerHeight }));
    look(frame, { pad: 24, ease: 0.8 });
    return popup;
  };
  const finishWindow = async (popup, moment) => {
    await press(popup, "#confirm", moment);
    await wait(async () => {
      if (!popup.isClosed()) await popup.waitForEvent("close");
      await visitor.ready();
    });
  };

  // Step 2: the gym signs what its records show.
  let popup = await companyWindow(2, line("09").end + 0.7);
  await finishWindow(popup, line("10").end + 0.35);
  look(await exactWords(), { ease: 0.6 });
  await at(caption("11", 1) - 0.55);
  await page.evaluate(() => scrollTo({ top: document.querySelector("#records").getBoundingClientRect().top + scrollY - 40, behavior: "smooth" }));
  await page.evaluate(async () => { // the smooth scroll has ended when nothing moves for 100 ms
    for (let last = -1; last !== scrollY;) { last = scrollY; await new Promise((resolve) => setTimeout(resolve, 100)); }
  });
  const signed = around(await place(page, ".record.gym"), await place(page, ".slip"));
  look(signed, { pad: 26, ease: 0.9 });

  // Step 3: the collector checks it.
  look(WHOLE, { when: line("12").start - 0.4, ease: 0.9 });
  popup = await companyWindow(3, line("12").start + 1.0);
  await finishWindow(popup, line("13").end + 0.3);
  look(WHOLE, { ease: 0.6 });

  // Step 4: only a fresh read changes the stamp.
  const step4 = line("14").start - 0.62;
  await press(page, '[data-step="4"]', step4);
  await wait(async () => {
    await page.waitForFunction(() => document.querySelector("#status").dataset.status === "CLOSED", null, { polling: "raf" });
  }, 0).catch(() => { throw new Error("The case did not close."); });
  log.sounds.push({ at: now() + 0.12, name: "stamp" });
  const closed = await place(page, ".record.collector");
  look({ ...closed, y: closed.y - 60, h: closed.h + 50 }, { pad: 10, ease: 0.5 });
  await visitor.ready();
  look(around(await place(page, ".record.gym"), await place(page, ".record.collector"), await place(page, "#ending")), { pad: 20, when: line("15").start - 0.4, ease: 1.2 });
  look(WHOLE, { when: line("16").start + 0.3, ease: 5 });
  log.cursor.push({ at: line("15").start + 0.6, x: 1700, y: 900 });
  await at(length + 0.5);

  recorder.stdin.write("q");
  await new Promise((resolve) => recorder.on("exit", resolve));
  log.modelCalls = (await visitor.modelCalls()).map(({ status, mock }) => ({ status, mock }));
  log.reply = await page.locator("#ns-msgs .ns-msg.bot:not(.ns-consent)").allInnerTexts();
  if (visitor.errors.length) throw new Error(`The page threw: ${visitor.errors.join("; ")}`);
  await writeFile(path.join(OUT, "capture.json"), JSON.stringify(log, null, 1));
  console.log(`Recorded. ${log.cuts.length} waits cut out, ${removed.toFixed(1)} seconds in all.`);
} finally {
  await context?.close();
  for (const child of started.reverse()) child.kill();
  await rm(profile, { recursive: true, force: true });
}
