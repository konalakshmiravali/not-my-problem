// Step 2. Records the story scenes and the live case site in a real Chrome window, in time
// with the narration. Needs Linux with Xvfb, openbox and ffmpeg.
//
//   node docs/video/capture.mjs OUT
//
// The audio sets the clock. Loading waits are marked and cut out later, so the footage
// always lines up with the words. NMP_MODEL_KEY (with NMP_MODEL and NMP_ROUTER) runs a real
// model. The key is added before recording starts and never appears in the footage. NMP_SITE
// rehearses on another copy of the case site.
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { CHROME, Visitor } from "../../scripts/lib/visitor.js";

const OUT = path.resolve(process.argv[2]);
const SITE = process.env.NMP_SITE || "https://nmp-case.konalakshmiravali.workers.dev/";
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
  const { ORIGINS } = await page.evaluate(() => import("/origins.js"));
  const sites = {};
  for (const [name, origin] of Object.entries(ORIGINS)) {
    const camera = await context.newPage();
    const session = await context.newCDPSession(camera);
    await session.send("Emulation.setDeviceMetricsOverride", { width: 500, height: 563, deviceScaleFactor: 3, mobile: false });
    await camera.goto(origin, { waitUntil: "networkidle" });
    const { data } = await session.send("Page.captureScreenshot", { format: "png" });
    sites[name] = { address: new URL(origin).host, picture: `data:image/png;base64,${data}` };
    await camera.close();
  }
  await page.goto(pathToFileURL(path.resolve("docs/video/opening.html")).href);
  await page.evaluate((pictures) => window.showSites(pictures), sites);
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

  const scene = async (number, moment, sound) => {
    await at(moment);
    if (sound) log.sounds.push({ at: now(), name: sound });
    await page.evaluate((one) => window.scene(one), number);
  };
  await scene(2, line("02").start - 0.1, "paper");
  await scene(3, line("03").start - 0.1, "paper");
  await scene(4, line("04").start - 0.1, "paper");
  await scene(5, line("05").start + 0.1);
  await scene(6, line("06").start - 0.1);
  await scene(7, caption("06", 1));
  await at(line("06").end + 0.35);
  await page.evaluate((site) => window.leave(site), SITE);
  await sleep(420);
  await wait(async () => {
    await page.waitForURL(SITE);
    await visitor.ready();
    await page.mouse.click(8, 300); // takes the focus out of the address bar
  });
  look(WHOLE, { ease: 0 });

  const allow = '.ns-consent button[data-d="allow"]';
  const open = '.ns-action-window button[data-d="open"]';
  look(await place(page, ".panel"), { pad: 8, ease: 1 });
  let panel; // it moves up when the conversation starts
  // The three websites, and what is just below them.
  const top = async () => { const { x, y, w } = await place(page, ".strip"); return { x, y: y - 6, w, h: 420 }; };
  const letter = () => place(page, ".exchange");
  const reply = () => place(page, "#ns-msgs .ns-msg.bot:not(.ns-consent, .ns-private-note)");

  // Asks for something and allows the contact, with the three websites in view.
  const ask = async (step, pressed, allowed) => {
    await press(page, `[data-step="${step}"]`, pressed);
    await sleep(200);
    await wait(() => page.locator(allow).last().waitFor());
    panel = await place(page, ".panel");
    look(around(await place(page, ".strip"), await place(page, ".ns-consent")), { pad: 10, ease: 0.7 });
    await press(page, allow, allowed);
    await sleep(700); // the line to the company is lit
  };
  // Opens the company's own window, in the middle of the screen.
  const openWindow = async (moment) => {
    await wait(() => page.locator(open).last().waitFor(), 100);
    const opening = context.waitForEvent("page");
    await press(page, open, moment);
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
    look(await popup.evaluate(() => ({ x: screenX, y: screenY, w: outerWidth, h: outerHeight })), { pad: 24, ease: 0.7 });
    return popup;
  };
  const confirm = async (popup, moment) => {
    await press(popup, "#confirm", moment);
    await wait(async () => {
      if (!popup.isClosed()) await popup.waitForEvent("close");
      await visitor.ready();
    });
  };

  // The gym's unsigned answer.
  log.cursor.push({ at: line("07").start - 0.3, x: 1240, y: 700 });
  await ask(1, line("07").start + 0.9, line("07").start + 2.7);
  await wait(() => visitor.ready());
  await at(line("08").start - 0.3);
  look(await letter(), { pad: 24, ease: 0.9 });
  look(around(await letter(), await reply()), { pad: 16, when: line("09").start - 0.2, ease: 1.2 });

  // The gym signs what its records show.
  look(panel, { pad: 8, when: caption("09", 2) - 0.5, ease: 0.8 });
  await ask(2, caption("09", 2) + 0.9, line("09").end + 0.6);
  let popup = await openWindow(line("09").end + 1.9);
  await confirm(popup, line("10").start + 2.3);
  log.sounds.push({ at: now() + 0.05, name: "stamp" });
  look(await letter(), { pad: 24, ease: 0.7 });

  // The collector checks it.
  look(panel, { pad: 8, when: line("11").end - 0.1, ease: 0.9 });
  await ask(3, line("12").start + 0.5, line("12").start + 2.0);
  popup = await openWindow(line("12").start + 3.4);
  await confirm(popup, caption("13", 1) + 0.6);
  look(await letter(), { pad: 24, ease: 0.7 });

  // Only a fresh read changes the stamp.
  look(panel, { pad: 8, when: line("13").end + 0.1, ease: 0.7 });
  await press(page, '[data-step="4"]', line("14").start + 0.25);
  await wait(async () => {
    await page.waitForFunction(() => document.querySelector("#status").dataset.status === "CLOSED", null, { polling: "raf" });
  }, 0).catch(() => { throw new Error("The case did not close."); });
  log.sounds.push({ at: now() + 0.12, name: "stamp" });
  look(await top(), { pad: 0, ease: 0.6 });
  await visitor.ready();
  look(WHOLE, { when: line("16").start + 0.2, ease: 6 });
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
