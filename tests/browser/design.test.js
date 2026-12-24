import { describe, expect, it } from "vitest";
import { confirmWindow } from "../../scripts/lib/visitor.js";
import { useBrowser } from "./helpers.js";

const { origins, visit } = useBrowser();
const PHONE = { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true };

const nextStep = (visitor) => visitor.page.evaluate(() => [...document.querySelectorAll('[data-step][data-state="next"]')].map((button) => Number(button.dataset.step)));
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
  it("shows each company's words on its record, and moves to the next step only after success", () => visit(async (visitor) => {
    const { page } = visitor;
    expect(await nextStep(visitor)).toEqual([1]);
    expect(await page.isVisible("#gym-words")).toBe(false);

    await visitor.step(1);
    expect(await visitor.text("#gym-words")).toMatch(/Unsigned reply\s+Balance: zero\./);
    expect(await page.isVisible("#collector-words")).toBe(false);
    expect(await nextStep(visitor)).toEqual([2]);

    await visitor.step(2, { prompt: "cancel" });
    expect(await nextStep(visitor)).toEqual([2]);
    expect(await visitor.text("#gym-words")).toContain("Unsigned reply");
    await visitor.step(2);
    expect(await visitor.text("#gym-words")).toMatch(/Signed statement\s+.*cleared on 2026-03-03/);
    expect(await visitor.text("#held")).toBe("Held privately on this page");
    expect(await nextStep(visitor)).toEqual([3]);

    await visitor.step(3);
    expect(await visitor.text("#collector-words")).toMatch(/Decision\s+.*PAID_BEFORE_SALE/);
    expect(await visitor.text("#held")).toBe("Sent to Halden Recovery");
    expect([await visitor.status(), await visitor.text("#bar-status")]).toEqual(["Unpaid", "Unpaid"]);
    expect(await page.isVisible("#ending")).toBe(false);
    expect(await nextStep(visitor)).toEqual([4]);

    await visitor.step(4);
    expect([await visitor.status(), await visitor.text("#bar-status")]).toEqual(["Closed", "Closed"]);
    expect(await visitor.text("#ending")).toBe("Zero didn't mean paid. The signed date closed it.");
    expect(await nextStep(visitor)).toEqual([]);
    // Every step can still run again.
    expect(await page.locator("[data-step]:enabled").count()).toBe(4);
  }));

  it("does not say the gym said zero when it said something else", () => visit(async (visitor) => {
    await visitor.page.fill("#gym-reply", "We no longer hold this account.");
    await visitor.roundTrip();
    expect(await visitor.text("#ending")).toBe("The signed date closed it.");
  }));

  it("keeps the steps and the latest words in view on a phone", () => visit(async (visitor) => {
    const { page } = visitor;
    expect(await inView(page, '[data-step="1"]')).toBe(true);
    await visitor.step(1);
    for (const one of ['[data-step="2"]', "#notice", "#bar-status", ".ns-inputbar"]) expect([one, await inView(page, one)]).toEqual([one, true]);
    await visitor.step(2);
    await visitor.step(3);
    await visitor.step(4);
    expect(await inView(page, "#status")).toBe(true);
  }, { screen: PHONE }));

  it("does not animate when the visitor asks for less motion", () => visit(async (visitor) => {
    await visitor.useGuidedRun();
    await visitor.roundTrip({ guided: true });
    expect(await visitor.status()).toBe("Closed");
    expect(await visitor.page.evaluate(() => document.getAnimations().length)).toBe(0);
    expect(await visitor.page.evaluate(() => getComputedStyle(document.querySelector("#status")).animationName)).toBe("none");
  }, { screen: { reducedMotion: "reduce" } }));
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
