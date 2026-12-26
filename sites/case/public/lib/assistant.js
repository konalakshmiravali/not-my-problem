// Runs the runtime's chat: loads it, sends a step's message through the visitor's own
// message box, and reports what happened.

import { clearAnswer, lastAnswer, recordAnswer } from "./company-answers.js";

const GREETING = "Hi Maya. I can talk to the gym's agent and the collector's agent for you. I always ask you first.";
const START_LIMIT_MS = 5000;

export class Assistant {
  /**
   * @param {object} hooks
   * @param {() => object} hooks.privateData
   * @param {(message: string) => boolean} hooks.takeOver Runs a typed message that is a
   *   suggested one, and returns true if it did.
   * @param {(running: boolean, turn: {typed: boolean, readCase: boolean}) => void} hooks.onBusy
   * @param {(site: "gym" | "collector") => void} hooks.onContact A company's agent is asked
   *   something, after the visitor agreed.
   * @param {(asked: string, answer: object, result: object) => void} hooks.onAnswer That
   *   company answered.
   * @param {() => void} hooks.onModelFailure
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
    const prepare = (event) => {
      if (this.running) return;
      if (!this.sending && this.hooks.takeOver(this.input.value.trim())) {
        event.stopPropagation();
        event.preventDefault();
        return;
      }
      clearAnswer();
      this.readCase = false;
      this.typed = !this.sending;
      Object.assign(engine.slyData, this.hooks.privateData());
    };
    app.addEventListener("click", (event) => { if (event.target === this.sendButton) prepare(event); }, true);
    app.addEventListener("keydown", (event) => { if (event.target === this.input && event.key === "Enter" && !event.isComposing) prepare(event); }, true);

    new MutationObserver(() => {
      const running = this.#isRunning();
      if (running === this.running) return;
      this.running = running;
      this.hooks.onBusy(running, { typed: this.typed, readCase: this.readCase });
    }).observe(this.sendButton, { attributes: true, attributeFilter: ["class"] });
    this.running = false;

    // Every action's result passes through here before any agent sees it.
    const execute = engine.actions.execute.bind(engine.actions);
    engine.actions.execute = async (...args) => {
      const receipts = await execute(...args);
      for (const { action, result } of receipts || []) {
        const name = action.split("#").at(-1);
        if (name === "read_case") this.readCase = true;
        if (recordAnswer(name, result)) this.hooks.onAnswer(this.asked, lastAnswer(), result);
      }
      return receipts;
    };

    trace.addEventListener("event", ({ detail }) => {
      // The exact request the runtime sends to a company's agent.
      if (detail.phase === "start" && detail.kind === "remote_call") {
        this.asked = detail.requestPayload?.user_message?.text || "";
        this.hooks.onContact(detail.network === "gym_net" ? "gym" : "collector");
      }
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
    this.sending = true;
    this.sendButton.click();
    this.sending = false;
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

