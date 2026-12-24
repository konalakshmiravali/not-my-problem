import { Assistant } from "./lib/assistant.js";
import { openCase, readCase, savedCase } from "./lib/case-api.js";
import { lastAnswer, recordAnswer } from "./lib/company-answers.js";
import { askGym, getStatement, sendStatement } from "./lib/guided.js";
import { DEFAULT_SITUATION, SITUATIONS } from "./lib/situations.js";
import { describeStatus } from "./lib/status.js";
import { DEFAULT_REPLY, STEP_MESSAGES, explainDecision, explainReply, explainStatement, explainStatus } from "./lib/wording.js";

const $ = (selector) => document.querySelector(selector);
const stepButtons = [...document.querySelectorAll("[data-step]")];

const RETRY = {
  1: "The gym did not answer. You can run step 1 again.",
  2: "No statement arrived. You can run step 2 again. Confirm within 90 seconds of starting the step.",
  3: "The collector did not take the statement. You can run step 3 again.",
};
const NEXT = {
  1: "This is unsigned, so it is not proof. Next: step 2.",
  2: "The signed statement is held on this page. Next: step 3.",
  3: "The status above changes only when step 4 reads the collector's record.",
};

let record = null; // the case, as the collector returned it when the page loaded
let situation = DEFAULT_SITUATION;
let assistant = null;
let guidedStatement = null;
let busy = true;
let turnRunning = false;
let gymReply = null; // what the gym's front desk said on this page
const done = new Set(); // the steps that succeeded

function drawBusy() {
  const blocked = busy || turnRunning;
  for (const button of stepButtons) button.disabled = blocked || !record;
  $("#new-case").disabled = blocked;
  document.body.dataset.ready = String(!blocked);
  drawSteps();
}

// The next step follows from what has happened, so "New chat" or a new statement moves
// it back as needed.
function drawSteps() {
  const held = Boolean(heldStatement());
  const finished = { 1: done.has(1) || held, 2: held || done.has(3), 3: done.has(3), 4: done.has(4) };
  const next = done.has(4) ? null : [1, 2, 3, 4].find((step) => !finished[step]);
  for (const button of stepButtons) {
    const step = Number(button.dataset.step);
    button.dataset.state = step === next ? "next" : finished[step] ? "done" : "later";
    if (step === next) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
    button.title = finished[step] ? "Done. You can run it again." : "";
  }
}

function finish(step) {
  // Another statement or submission makes the later steps worth running again.
  if (step === 2) done.delete(3);
  if (step === 2 || step === 3) done.delete(4);
  // Reading the record early does not finish the case.
  if (step !== 4 || done.has(3)) done.add(step);
}

function notice(text) {
  $("#notice").textContent = text;
}

// Drawn from the company's own answer, so it stays right even when an agent misquotes it.
function drawAnswer(step) {
  const { company, exact_words } = lastAnswer();
  notice(`${company}'s exact words: "${exact_words}" ${NEXT[step]}`);
}

const WORDS = {
  1: ["#gym-words", "unsigned", "Unsigned reply"],
  2: ["#gym-words", "signed", "Signed statement"],
  3: ["#collector-words", "decision", "Decision"],
};

// Puts a company's latest words on its record.
function drawWords() {
  const { ok, step, exact_words } = lastAnswer();
  if (!ok) return;
  if (step === 1) gymReply = exact_words;
  const [place, kind, label] = WORDS[step];
  const box = $(place);
  box.querySelector(".tag").textContent = label;
  box.querySelector(".tag").dataset.kind = kind;
  box.querySelector("blockquote").textContent = exact_words;
  box.hidden = false;
}

function heldStatement() {
  return assistant ? assistant.statement : guidedStatement;
}

function drawHeld() {
  const state = !heldStatement() ? "none" : done.has(3) ? "sent" : "held";
  $("#held").textContent = { none: "None yet", held: "Held privately on this page", sent: "Sent to Halden Recovery" }[state];
  $(".slip").dataset.state = state;
  drawSteps();
}

// The only code that draws the account status.
function drawStatus(code) {
  const { label, confirmed } = describeStatus(code);
  const stamp = $("#status");
  const changed = confirmed && stamp.dataset.status !== "UNKNOWN" && stamp.dataset.status !== code;
  for (const place of [stamp, $("#bar-status")]) {
    place.textContent = label;
    place.dataset.status = confirmed ? code : "UNKNOWN";
  }
  stamp.classList.toggle("stamped", changed);
  $("#ending").textContent = `${gymReply === DEFAULT_REPLY ? "Zero didn't mean paid. " : ""}The signed date closed it.`;
  $("#ending").hidden = code !== "CLOSED";
  $("#status-time").textContent = confirmed ? `Read from the collector's record at ${new Date().toLocaleTimeString()}` : "";
}

function drawCase() {
  $("#case-number").textContent = record?.case_number || "None";
  if (!record) return;
  const { debt } = record;
  $("#owed").textContent = new Intl.NumberFormat("en-US", { style: "currency", currency: debt.currency }).format(debt.amount_minor / 100);
  $("#debt").textContent = `${(debt.amount_minor / 100).toFixed(2)} ${debt.currency} from ${debt.original_creditor}, account ${debt.account_reference}`;
  $("#sold").textContent = debt.sold_on;
}

async function readStatus() {
  try {
    const fresh = await readCase(record.case_number);
    if (fresh?.case_number !== record.case_number) throw new Error("This is not the case's record.");
    drawStatus(fresh.status);
    return describeStatus(fresh.status).confirmed ? fresh.status : null;
  } catch {
    drawStatus(null);
    return null;
  }
}

function privateData() {
  return {
    case_ref: { case_number: record.case_number, collector: record.collector },
    membership_ref: SITUATIONS.find((one) => one.id === situation).membership,
    demo_gym_reply: $("#gym-reply").value.trim() || DEFAULT_REPLY,
  };
}

const guidedMode = () => $("#mode-guided").checked;

function guidedLog(speaker, text) {
  const line = document.createElement("p");
  const name = document.createElement("strong");
  name.textContent = `${speaker}: `;
  line.append(name, text);
  $("#guided-log").append(line);
}

const GUIDED = {
  1: async () => {
    const result = await askGym(privateData());
    recordAnswer("front_desk_reply", result);
    return explainReply(result.reply);
  },
  2: async () => {
    const result = await getStatement(privateData());
    recordAnswer("issue_statement", result);
    guidedStatement = result.sly_data.payment_statement;
    if (assistant) assistant.statement = guidedStatement;
    return explainStatement(result.message);
  },
  3: async () => {
    const result = await sendStatement({ ...privateData(), payment_statement: heldStatement() });
    recordAnswer("submit_statement", result);
    return explainDecision(lastAnswer().exact_words);
  },
  4: async (status) => explainStatus(status),
};

async function runGuided(step, status) {
  guidedLog("You (prewritten)", STEP_MESSAGES[step]);
  try {
    guidedLog("Guide (prewritten, no AI)", await GUIDED[step](status));
    if (step !== 4) drawWords();
    return true;
  } catch (error) {
    guidedLog("Guide (prewritten, no AI)", `That did not finish. ${error.message}`);
    return false;
  }
}

async function runStep(step) {
  if (busy || turnRunning) return;
  busy = true;
  drawBusy();
  notice("");
  try {
    if (step === 3 && !heldStatement()) {
      notice("You have no signed statement yet. Run step 2 to get one from the gym.");
      return;
    }
    // Read the record first, so no model can delay or change the status.
    const status = step === 4 ? await readStatus() : null;
    if (step === 4 && !status) notice("The status could not be confirmed. You can run step 4 again.");
    const before = heldStatement();
    // The runtime asks for permission in the chat, so bring it into view. Step 4 changes
    // the stamp instead.
    if (step === 4) $(".stamp-row").scrollIntoView({ block: "center" });
    else if (guidedMode()) $("#guided").scrollIntoView({ block: "start" });
    else if (assistant) $('[data-ns-slot="chat"]').scrollIntoView({ block: "start" });
    let worked;
    if (guidedMode()) worked = await runGuided(step, status);
    else if (assistant) worked = await assistant.run(step, STEP_MESSAGES[step]);
    else throw new Error("The assistant could not load. Choose the guided run.");
    if (step === 2) worked = Boolean(heldStatement()) && heldStatement() !== before;
    if (step !== 4) worked ? drawAnswer(step) : notice(RETRY[step]);
    if (step === 4 ? status : worked) finish(step);
  } catch (error) {
    notice(error.message);
  } finally {
    busy = false;
    drawHeld();
    drawBusy();
    // The answer makes the step bar taller, which pushes the chat down. Bring the chat
    // back, unless the visitor has scrolled up to the records.
    if (step !== 4 && assistant && !guidedMode() && $(".step-bar").getBoundingClientRect().top <= 0) $('[data-ns-slot="chat"]').scrollIntoView({ block: "nearest" });
  }
}

async function newCase() {
  busy = true;
  drawBusy();
  try {
    await openCase($("#situation").value);
    // A reload clears the chat, the private fields and the partner sessions together.
    location.reload();
  } catch (error) {
    notice(`A new case could not be started. ${error.message}`);
    busy = false;
    drawBusy();
  }
}

async function loadCase() {
  const saved = savedCase();
  situation = saved?.situation || DEFAULT_SITUATION;
  $("#situation").value = situation;
  try {
    record = (saved && await readCase(saved.caseNumber)) || await openCase(situation);
    drawCase();
    drawStatus(record.status);
    // A decided case needs no more steps after a reload.
    if (record.status !== "UNPAID") for (const step of [1, 2, 3, 4]) done.add(step);
    drawStory();
  } catch (error) {
    drawCase();
    drawStatus(null);
    notice(`The case could not be loaded. ${error.message} Reload the page, or start a new case.`);
  }
}

async function loadAssistant() {
  const loading = new Assistant({
    privateData: () => (record ? privateData() : {}),
    onBusy: (running) => { turnRunning = running; drawWords(); drawBusy(); drawHeld(); },
    onModelFailure: () => { $("#model-help").hidden = false; },
  });
  try {
    await loading.start();
    assistant = loading;
    $("#assistant-status").textContent = "Assistant connected to this page.";
    $("#key-offer").hidden = !assistant.scripted;
    $("#ns-newchat").addEventListener("click", () => setTimeout(drawHeld));
  } catch (error) {
    console.error("Assistant startup failed", error);
    $("#assistant-status").textContent = "The assistant could not load. You can still use the guided run.";
    $("#model-help").hidden = false;
  }
}

function openKeySettings() {
  const settings = $("#agent-app .ns-settings");
  if (!settings) return;
  settings.open = true;
  settings.scrollIntoView({ block: "start" });
  $("#agent-app input[type=password]").focus({ preventScroll: true });
}

// The story she tells depends on what really happened.
function drawStory() {
  if (situation === DEFAULT_SITUATION) return;
  $("#headline").textContent = "She says she paid. Then the gym sold the debt.";
  $("#story-note").textContent = `This story: ${SITUATIONS.find((one) => one.id === situation).label.toLowerCase()}.`;
}

function drawMode() {
  $("#guided").hidden = !guidedMode();
}

$("#situation").replaceChildren(...SITUATIONS.map(({ id, label }) => new Option(label, id)));
$("#gym-reply").value = DEFAULT_REPLY;
$("#mode-assistant").checked = true;
for (const button of stepButtons) button.addEventListener("click", () => runStep(Number(button.dataset.step)));
for (const radio of document.querySelectorAll("[name=mode]")) radio.addEventListener("change", drawMode);
$("#new-case").addEventListener("click", newCase);
$("#use-guided").addEventListener("click", () => { $("#mode-guided").checked = true; drawMode(); $("#model-help").hidden = true; });
for (const button of [$("#add-key"), $("#use-key")]) button.addEventListener("click", openKeySettings);
// The chat fills the space the step bar leaves.
new ResizeObserver(([bar]) => {
  document.documentElement.style.setProperty("--bar", `${Math.ceil(bar.borderBoxSize[0].blockSize)}px`);
}).observe($(".step-bar"));
drawBusy();
drawMode();
await Promise.all([loadCase(), loadAssistant()]);
busy = false;
drawHeld();
drawBusy();
