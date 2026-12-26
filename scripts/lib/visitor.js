// Drives the case site as a visitor would, for the browser tests and the go/no-go run.
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";

export const CHROME = [process.env.NMP_CHROME, "/opt/pw-browsers/chromium"].filter(Boolean).find((file) => existsSync(file));
// A step ends within the runtime's 90-second limit.
const STEP_LIMIT_MS = 120_000;

export function launchBrowser(options = {}) {
  return chromium.launch({ ...(CHROME ? { executablePath: CHROME } : { channel: "chrome" }), ...options });
}

export class Visitor {
  /**
   * @param {import("playwright-core").Browser} browser
   * @param {{case: string, gym: string, collector: string}} origins
   * @param {{address?: string, screen?: object}} [options] address: a made-up visitor
   *   address, for local runs only. It keeps each test under the limit on new cases.
   *   screen: browser context options, such as the viewport.
   */
  static async open(browser, origins, { address, screen = {} } = {}) {
    const visitor = new Visitor();
    visitor.origins = origins;
    visitor.context = await browser.newContext(screen);
    visitor.context.setDefaultTimeout(20_000);
    if (address) {
      await visitor.context.route(`${origins.case}/api/cases`, (route) => route.continue({ headers: { ...route.request().headers(), "cf-connecting-ip": address } }));
    }
    visitor.requests = [];
    visitor.responses = [];
    visitor.errors = [];
    visitor.context.on("request", (request) => visitor.requests.push({ url: request.url(), method: request.method(), body: request.postData() || "", headers: request.headers() }));
    visitor.context.on("response", (response) => {
      if (!response.url().includes("/runtime/")) visitor.responses.push({ url: response.url(), text: response.text().catch(() => "") });
    });
    visitor.context.on("weberror", (error) => visitor.errors.push(error.error().message));
    visitor.page = await visitor.context.newPage();
    await visitor.page.goto(origins.case);
    await visitor.ready();
    return visitor;
  }

  async ready() {
    await this.page.waitForSelector('body[data-ready="true"]', { timeout: STEP_LIMIT_MS });
  }

  close() {
    return this.context.close();
  }

  text(selector) {
    return this.page.locator(selector).innerText();
  }

  status() {
    return this.text("#status");
  }

  caseNumber() {
    return this.text("#case-number");
  }

  notice() {
    return this.text("#notice");
  }

  async lastReply() {
    return this.page.locator("#ns-msgs .ns-msg.bot:not(.ns-consent)").filter({ hasNot: this.page.locator(".ns-private-value") }).last().innerText();
  }

  // The newest letter in the chat: a company's own words.
  letter() {
    return this.page.locator("#ns-msgs .exchange").last().innerText();
  }

  statement() {
    return this.page.evaluate(() => window.__nsweb.engine.slyData.payment_statement || null);
  }

  modelRequests() {
    return this.requests.filter(({ url, method }) => url.includes("/chat/completions") && method === "POST");
  }

  // Opens the controls under the chat that change the made-up story.
  async openStory() {
    if (!(await this.page.locator("#story").evaluate((story) => story.open))) await this.page.click("#story > summary");
  }

  async setGymReply(text) {
    await this.openStory();
    await this.page.fill("#gym-reply", text);
  }

  /**
   * Sends one of the four suggested messages: with its button when the page shows it, or
   * by typing it when the page would not suggest it yet.
   */
  async send(step) {
    const button = this.page.locator(`[data-step="${step}"]`);
    const state = await button.getAttribute("data-state");
    if (state === "later") {
      await this.page.fill("#ns-input", await button.textContent());
      await this.page.press("#ns-input", "Enter");
      return;
    }
    if (state === "done") await this.page.click("#again > summary");
    await button.click();
  }

  async newCase(situation) {
    const before = await this.caseNumber();
    await this.openStory();
    await this.page.selectOption("#situation", situation);
    await this.page.click("#new-case");
    await this.page.waitForFunction((old) => {
      const now = document.querySelector("#case-number")?.textContent;
      return /^C-/.test(now) && now !== old;
    }, before);
    await this.ready();
  }

  /**
   * Adds a model key as a visitor would, and waits for the page to use it.
   *
   * @returns {Promise<string | null>} Null when the page uses it, or what the page said.
   */
  async useModel({ router, model, key }) {
    // Set the fields in the page: an error from fill() would repeat the key.
    await this.page.evaluate((values) => {
      for (const [id, value] of values) {
        const field = document.querySelector(id);
        field.value = value;
        field.dispatchEvent(new Event("input", { bubbles: true }));
      }
      window.beforeKey = true;
      document.querySelector("#ns-profile-hint").textContent = "";
      document.querySelector("#ns-apply").click();
    }, [["#ns-key", key], ["#ns-router", router], ["#ns-model", model]]);
    // The page either reloads or says what is wrong.
    const said = await this.page.waitForFunction(() => {
      if (!window.beforeKey) return "reloaded";
      const hint = document.querySelector("#ns-profile-hint").textContent.trim();
      return /Reloading/.test(hint) ? "" : hint;
    }, null, { timeout: 30_000 }).then((result) => result.jsonValue());
    if (said !== "reloaded") return said;
    await this.ready();
    const used = await this.page.evaluate(() => ({ mock: window.__nsweb.engine.mockLLM, router: window.__nsweb.engine.top?.llm?.baseUrl, model: window.__nsweb.engine.modelOverride }));
    return !used.mock && used.router === router && used.model === model ? null : "It is still using another model.";
  }

  // How each model request ended, from the runtime's own record.
  modelCalls() {
    return this.page.evaluate(() => window.__nsweb.trace.events
      .filter(({ kind, phase }) => kind === "model_call" && phase === "end")
      .map(({ status, error, httpStatus, responseText, mock }) => ({ status, error, httpStatus, responseText, mock: Boolean(mock) })));
  }

  async useGuidedRun() {
    await this.openStory();
    await this.page.check("#mode-guided");
  }

  /**
   * Sends one suggested message and waits for its end.
   *
   * @param {number} step
   * @param {object} [options]
   * @param {boolean} [options.guided]
   * @param {"allow" | "decline"} [options.consent] The answer to the runtime's consent card.
   * @param {"open" | "cancel"} [options.prompt] The answer to the prompt that opens a company's window.
   * @param {(window: import("playwright-core").Page) => Promise<void>} [options.inWindow] What the visitor does there.
   */
  async step(step, { guided = false, consent = "allow", prompt = "open", inWindow = confirmWindow } = {}) {
    await this.send(step);
    if (step !== 4 && !guided) {
      await this.page.locator(`.ns-consent button[data-d="${consent}"]`).click();
      if (consent === "decline") return this.ready();
    }
    if (step === 2 || step === 3) {
      const button = this.page.locator(`.ns-action-window button[data-d="${prompt}"]`);
      if (prompt === "cancel") {
        await button.click();
      } else {
        const [window] = await Promise.all([this.context.waitForEvent("page"), button.click()]);
        await window.waitForSelector("#confirm");
        await inWindow(window);
      }
    }
    await this.ready();
  }

  async roundTrip(options) {
    for (const step of [1, 2, 3, 4]) await this.step(step, options);
  }
}

// Confirms, then waits until the company closes its window. An error shown there fails at
// once instead of leaving the step waiting.
export async function confirmWindow(window) {
  const closed = window.isClosed() ? Promise.resolve() : window.waitForEvent("close", { timeout: STEP_LIMIT_MS });
  await window.click("#confirm").catch((error) => {
    if (!window.isClosed()) throw error;
  });
  const refused = window.locator(".error:visible").waitFor({ timeout: STEP_LIMIT_MS }).then(() => window.innerText(".error"));
  const message = await Promise.race([closed.then(() => null), refused.catch(() => null)]);
  if (message) throw new Error(`The company's window said: ${message}`);
}
