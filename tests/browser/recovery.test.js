import { describe, expect, it } from "vitest";
import { confirmWindow } from "../../scripts/lib/visitor.js";
import { useBrowser, userMessages } from "./helpers.js";

const { visit } = useBrowser();
const cancelWindow = (window) => window.click("#cancel").catch(() => {});

describe("steps that do not finish", () => {
  it("can be run again after a declined card, a cancelled prompt, a cancelled window or a closed window", () => visit(async (visitor) => {
    await visitor.step(1, { consent: "decline" });
    expect(await visitor.notice()).toMatch(/did not answer.*step 1 again/);

    for (const options of [{ consent: "decline" }, { prompt: "cancel" }, { inWindow: cancelWindow }, { inWindow: (window) => window.close() }]) {
      await visitor.step(2, options);
      expect(await visitor.notice()).toMatch(/No statement arrived.*step 2 again/);
      expect(await visitor.text("#held")).toBe("None yet");
    }
    await visitor.step(2);
    expect(await visitor.text("#held")).toBe("Held privately on this page");

    for (const options of [{ consent: "decline" }, { prompt: "cancel" }, { inWindow: cancelWindow }]) {
      await visitor.step(3, options);
      expect(await visitor.notice()).toMatch(/did not take the statement.*step 3 again/);
    }
    await visitor.step(4);
    expect(await visitor.status()).toBe("Unpaid");
    await visitor.step(3);
    await visitor.step(4);
    expect(await visitor.status()).toBe("Closed");
  }));

  it("shows an error for a wrong code and issues nothing until it is right", () => visit(async (visitor) => {
    await visitor.step(2, {
      inWindow: async (window) => {
        await window.fill("#field-code", "111111");
        await window.click("#confirm");
        await window.locator(".error", { hasText: "do not match" }).waitFor();
        expect(await visitor.statement()).toBeNull();
        await window.fill("#field-code", "246810");
        await confirmWindow(window);
      },
    });
    expect(await visitor.statement()).not.toBeNull();
  }));

  it("sends nothing in step 3 without a statement", () => visit(async (visitor) => {
    await visitor.page.click('[data-step="3"]');
    await visitor.ready();
    expect(await visitor.notice()).toMatch(/no signed statement yet.*step 2/);
    expect(await userMessages(visitor)).toBe(0);
    expect(visitor.modelRequests()).toEqual([]);
  }));
});
