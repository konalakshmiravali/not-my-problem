import { afterAll, beforeAll, inject } from "vitest";
import { Visitor, launchBrowser } from "../../scripts/lib/visitor.js";

// Shares one browser among a file's tests. Every visitor gets a made-up address, so the
// limit on new cases counts them apart.
export function useBrowser() {
  const origins = inject("origins");
  let browser;
  beforeAll(async () => { browser = await launchBrowser(); });
  afterAll(() => browser?.close());
  const randomAddress = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 255)).join(".")}`;
  return {
    origins,
    // Runs a test as a new visitor, and fails if the page threw an error.
    visit: async (test, options = {}) => {
      const visitor = await Visitor.open(browser, origins, { address: randomAddress(), ...options });
      try {
        await test(visitor);
        if (visitor.errors.length) throw new Error(`The page threw: ${visitor.errors.join("; ")}`);
      } finally {
        await visitor.close();
      }
    },
  };
}

// Records what the case page sends to each company: the private fields each partner
// network is given, and the ones that cross to its bridge.
export async function recordPrivateFields(visitor) {
  await visitor.page.evaluate(() => {
    window.sentPrivately = [];
    window.__nsweb.trace.addEventListener("event", ({ detail }) => {
      if (detail.phase === "start" && detail.kind === "remote_call") window.sentPrivately.push({ to: detail.peerOrigin, via: "network", fields: Object.keys(detail.requestPayload.sly_data).sort() });
    });
    const post = MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage = function (message, ...rest) {
      if (message?.type === "execute") window.sentPrivately.push({ to: message.name, via: "bridge", fields: Object.keys(message.slyData).sort() });
      return post.call(this, message, ...rest);
    };
  });
  return () => visitor.page.evaluate(() => window.sentPrivately);
}

export const userMessages = (visitor) => visitor.page.locator("#ns-msgs .ns-msg.user").count();
export const consentCards = (visitor) => visitor.page.locator('#ns-msgs .ns-consent:not(.ns-action-window)').count();
