import { describe, expect, it } from "vitest";
import { confirmWindow } from "../../scripts/lib/visitor.js";
import { useBrowser } from "./helpers.js";

const { origins, visit } = useBrowser();
const PHONE = { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true };

const sidewaysScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const inView = (page, selector) => page.evaluate(async (one) => {
  const node = document.querySelector(one);
  await Promise.all(node.getAnimations().map((animation) => animation.finished)); // the stamp
  const { top, bottom, left, right } = node.getBoundingClientRect();
  return top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth;
}, selector);

// Every visible text whose contrast with its background is under 4.5 to 1. Switched-off
// buttons are left out, as in the WCAG rule.
const faintText = (page) => page.evaluate(() => {
  const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const read = (color) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = color;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top, under) => [0, 1, 2].map((n) => top[n] * top[3] + under[n] * (1 - top[3]));
  const light = (color) => color.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, n) => sum + v * [0.2126, 0.7152, 0.0722][n], 0);
  const behind = (node) => (node ? over(read(getComputedStyle(node).backgroundColor), behind(node.parentElement)) : [255, 255, 255]);
  const faint = [];
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const node = texts.currentNode.parentElement;
    if (!texts.currentNode.data.trim() || !node.checkVisibility() || node.closest(":disabled, script, style, option")) continue;
    const back = behind(node);
    const [a, b] = [light(over(read(getComputedStyle(node).color), back)), light(back)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    if (ratio < 4.5) faint.push(`${ratio.toFixed(2)} ${node.className || node.tagName}: ${texts.currentNode.data.trim().slice(0, 40)}`);
  }
  return faint;
});

describe("the case page", () => {
  it.each([["a computer", { viewport: { width: 1280, height: 720 } }], ["a phone", PHONE]])("keeps the chat, the status and a company's words in view on %s", (_, screen) => visit(async (visitor) => {
    const { page } = visitor;
    for (const one of ["h1", "#status", '[data-step="1"]', ".ns-inputbar"]) expect([one, await inView(page, one)]).toEqual([one, true]);
    await visitor.step(1);
    await page.waitForTimeout(200); // the chat settles
    for (const one of ["#status", ".exchange q", '[data-step="2"]', ".ns-inputbar"]) expect([one, await inView(page, one)]).toEqual([one, true]);
    await visitor.step(2);
    await visitor.step(3);
    await visitor.step(4);
    for (const one of ["#status", "#ending", ".ns-inputbar"]) expect([one, await inView(page, one)]).toEqual([one, true]);
  }, { screen }));

  it("does not animate when the visitor asks for less motion", () => visit(async (visitor) => {
    await visitor.roundTrip();
    expect(await visitor.status()).toBe("Closed");
    expect(await visitor.page.evaluate(() => document.getAnimations().length)).toBe(0);
    expect(await visitor.page.evaluate(() => ["#status", ".seal"].map((one) => getComputedStyle(document.querySelector(one)).animationName))).toEqual(["none", "none"]);
  }, { screen: { reducedMotion: "reduce" } }));
});

describe("the companies' pages", () => {
  it.each([["gym", "gym_net", "Ironleaf Gym"], ["collector", "collector_net", "Halden Recovery"]])("say where the %s's agent is published", (site, network, brand) => visit(async (visitor) => {
    const { page } = visitor;
    await page.goto(origins[site]);
    expect(await visitor.text("#agent-address")).toBe(`${new URL(origins[site]).origin}/${network}`);
    const [listing, agent] = await Promise.all(["Site listing", "agent file"].map(async (name) => (await page.request.get(await page.getByRole("link", { name }).evaluate((link) => link.href))).json()));
    expect(listing).toMatchObject({ brand, networks: [{ name: network }] });
    expect(JSON.stringify(agent)).toContain(`website_${site === "gym" ? "issue" : "submit"}_statement`);
  }));
});

describe("every page", () => {
  it("fits the screen and has readable text", () => visit(async (visitor) => {
    const { page } = visitor;
    const check = async (name, one = page) => {
      for (const width of [360, 390, 768, 1280]) {
        await one.setViewportSize({ width, height: 800 });
        expect([name, width, await sidewaysScroll(one)]).toEqual([name, width, 0]);
      }
      expect([name, await faintText(one)]).toEqual([name, []]);
    };
    await check("start");
    await visitor.roundTrip();
    await visitor.openStory();
    await visitor.page.locator(".ns-settings").evaluate((settings) => { settings.open = true; });
    await visitor.page.locator("#model-help").evaluate((help) => { help.hidden = false; });
    await check("closed");
    for (const url of [origins.gym, `${origins.gym}/staff`, origins.collector]) {
      await page.goto(url, { waitUntil: "networkidle" });
      await check(url);
    }
  }));

  it.each([["a computer", null, 700], ["a phone", PHONE.viewport, 360]])("shows the confirm button at once in a company's window on %s", (_, size, width) => visit(async (visitor) => {
    const seen = [];
    const inWindow = async (window) => {
      if (size) await window.setViewportSize(size);
      await window.waitForFunction(() => [...document.querySelectorAll("link")].every((link) => link.sheet));
      seen.push({
        width: await window.evaluate(() => innerWidth),
        scrolled: await window.evaluate(() => scrollY),
        confirm: await inView(window, "#confirm"),
        sideways: await sidewaysScroll(window),
        faint: await faintText(window),
      });
      await confirmWindow(window);
    };
    await visitor.step(2, { inWindow });
    await visitor.step(3, { inWindow });
    const good = { width, scrolled: 0, confirm: true, sideways: 0, faint: [] };
    expect(seen).toEqual([good, good]);
  }));
});
