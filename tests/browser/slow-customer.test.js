import { describe, expect, it } from "vitest";
import { useBrowser } from "./helpers.js";

const { visit } = useBrowser();

describe("slow customer", () => {
  it("recovers by reissue when the visitor takes over 90 seconds in the gym's window", () => visit(async (visitor) => {
    await visitor.step(2, {
      inWindow: async (window) => {
        await visitor.page.waitForTimeout(93_000);
        await window.click("#confirm", { timeout: 3000 }).catch(() => {});
      },
    });
    expect(await visitor.notice()).toMatch(/No statement arrived/);
    expect(await visitor.statement()).toBeNull();
    for (const step of [2, 3, 4]) await visitor.step(step);
    expect(await visitor.status()).toBe("Closed");
  }), 200_000);
});
