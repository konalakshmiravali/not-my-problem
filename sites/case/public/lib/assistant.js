// Runs the runtime's chat: loads it, sends a step's message through the visitor's own
// message box, and reports what happened.

import { clearAnswer, lastAnswer, recordAnswer } from "./company-answers.js";

const GREETING = "I can ask the gym about your payment, get a signed statement and send it to the collector. Use the numbered steps above, one at a time.";
const START_LIMIT_MS = 5000;

export class Assistant {
  /**
   * @param {{privateData: () => object, onBusy: (busy: boolean) => void, onModelFailure: () => void}} hooks
   */
  constructor(hooks) {
    this.hooks = hooks;
  }

  async start() {
    const { boot } = await import("../runtime/index.js");
    const { engine, trace } = await boot("#agent-app", {
      originUrl: new URL("/", location.href).href,
      sandboxWorkerUrl: new URL("/runtime/sandbox-worker.js", location.href).href,
    });
    this.engine = engine;
    this.input = document.querySelector("#ns-input");
    this.sendButton = document.querySelector("#ns-send");
    const greeting = document.querySelector("#ns-msgs .ns-msg.bot");
    if (greeting && (engine.mockLLM || engine.byokKey)) greeting.textContent = GREETING;

    // "New chat" clears the private fields, so set them again before every message. These
    // listeners run before the runtime's own.
    const app = document.querySelector("#agent-app");
    const prepare = () => {
      if (this.running) return;
      clearAnswer();
      Object.assign(engine.slyData, this.hooks.privateData());
    };
    app.addEventListener("click", (event) => { if (event.target === this.sendButton) prepare(); }, true);
    app.addEventListener("keydown", (event) => { if (event.target === this.input && event.key === "Enter") prepare(); }, true);

    new MutationObserver(() => {
      const running = this.#isRunning();
      if (running === this.running) return;
      this.running = running;
      this.hooks.onBusy(running);
    }).observe(this.sendButton, { attributes: true, attributeFilter: ["class"] });
    this.running = false;

    // Every action's result passes through here before any agent sees it.
    const execute = engine.actions.execute.bind(engine.actions);
    engine.actions.execute = async (...args) => {
      const receipts = await execute(...args);
      for (const { action, result } of receipts || []) recordAnswer(action.split("#").at(-1), result);
      return receipts;
    };

    trace.addEventListener("event", ({ detail }) => {
      if (detail.phase === "end" && detail.kind === "model_call" && detail.status === "error" && !/time limit|timed out|aborted|cancel/i.test(detail.error || "")) this.hooks.onModelFailure();
    });
  }

  // True until the visitor adds a key: a script answers instead of a model.
  get scripted() {
    return this.engine.mockLLM;
  }

  get statement() {
    return this.engine.slyData.payment_statement || null;
  }

  set statement(value) {
    this.engine.slyData.payment_statement = value;
  }

  /**
   * Sends one message and waits for the turn to end.
   *
   * @returns {Promise<boolean>} True when the step's company action succeeded.
   */
  async run(step, message) {
    const draft = this.input.value;
    this.input.value = message;
    const started = this.#until(true, START_LIMIT_MS);
    this.sendButton.click();
    if (!(await started)) throw new Error("The assistant did not start. Check AI model settings below, or use the guided run.");
    this.input.value = draft;
    await this.#until(false);
    const answer = lastAnswer();
    return step === 4 || (answer.ok && answer.step === step);
  }

  #isRunning() {
    return this.sendButton.classList.contains("ns-send-steering");
  }

  #until(running, limitMs) {
    return new Promise((resolve) => {
      if (this.#isRunning() === running) return resolve(true);
      const timer = limitMs && setTimeout(() => { observer.disconnect(); resolve(false); }, limitMs);
      const observer = new MutationObserver(() => {
        if (this.#isRunning() !== running) return;
        observer.disconnect();
        clearTimeout(timer);
        resolve(true);
      });
      observer.observe(this.sendButton, { attributes: true, attributeFilter: ["class"] });
    });
  }
}

