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
  1: "The gym's agent did not answer. You can ask again.",
  2: "No statement arrived. You can ask again. Confirm in the gym's window within 90 seconds.",
  3: "The collector did not take the statement. You can send it again.",
  4: "The status could not be confirmed. You can ask again.",
};

let record = null; // the case, as the collector returned it when the page loaded
let situation = DEFAULT_SITUATION;
let assistant = null;
let guidedStatement = null;
let busy = true;
let turnRunning = false;
let gymReply = null; // what the gym's front desk said on this page
const done = new Set(); // the suggested messages that succeeded, by step

function drawBusy() {
  const blocked = busy || turnRunning;
  for (const button of stepButtons) button.disabled = blocked || !record;
  $("#ask").dataset.busy = String(blocked);
  $("#new-case").disabled = blocked;
  document.body.dataset.ready = String(!blocked);
  drawSteps();
}

// Suggests the next message and keeps the earlier ones under "Ask again". The next step
// follows from what has happened, so "New chat" or a new statement moves it back as needed.
function drawSteps() {
  const held = Boolean(heldStatement());
  const finished = { 1: done.has(1) || held, 2: held || done.has(3), 3: done.has(3), 4: done.has(4) };
  const next = done.has(4) ? null : [1, 2, 3, 4].find((step) => !finished[step]);
  for (const button of stepButtons) {
    const step = Number(button.dataset.step);
    const state = step === next ? "next" : finished[step] ? "done" : "later";
    if (button.dataset.state === state) continue;
    button.dataset.state = state;
    const place = $({ next: "#suggested", done: "#again", later: "#later" }[state]);
    place.insertBefore(button, [...place.querySelectorAll("[data-step]")].find((one) => one.dataset.step > step) || null);
  }
  $("#suggested").hidden = next === null;
  $("#again").hidden = !Object.values(finished).some(Boolean);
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

const LABELS = { 1: ["unsigned", "Unsigned reply"], 2: ["signed", "Signed statement"], 3: ["decision", "Decision"] };

function element(tag, text = "", props = {}) {
  return Object.assign(document.createElement(tag), { textContent: text }, props);
}

// Shows in the chat what a company's agent was asked and what that company said. The
// answer comes from the company's own site, so it stays right even if an agent misquotes it.
function drawExchange(asked, { step, company, exact_words }) {
  if (step === 1) gymReply = exact_words;
  const card = element("div", "", { className: "exchange" });
  card.dataset.company = step === 3 ? "collector" : "gym";
  const question = element("p", "", { className: "asked" });
  question.append(element("strong", `Your assistant asked ${company}'s agent: `), asked);
  const [kind, label] = LABELS[step];
  const tag = element("span", label, { className: "tag" });
  tag.dataset.kind = kind;
  const answer = element("p", "", { className: "answered" });
  answer.append(element("strong", `${company}'s agent answered`), tag, element("q", exact_words));
  card.append(question, answer);
  const messages = $("#ns-msgs");
  messages.append(card);
  messages.scrollTop = messages.scrollHeight;
}

function heldStatement() {
  return assistant ? assistant.statement : guidedStatement;
}

function drawHeld() {
  const state = !heldStatement() ? "none" : done.has(3) ? "sent" : "held";
  $("#held").textContent = { none: "None yet", held: "Held privately on this page", sent: "Sent to Halden Recovery" }[state];
  $("#held").dataset.state = state;
  drawSteps();
}

// The only code that draws the account status.
function drawStatus(code) {
  const { label, confirmed } = describeStatus(code);
  const stamp = $("#status");
  const changed = confirmed && stamp.dataset.status !== "UNKNOWN" && stamp.dataset.status !== code;
  stamp.textContent = label;
  stamp.dataset.status = confirmed ? code : "UNKNOWN";
  stamp.classList.toggle("stamped", changed);
  $("#ending").textContent = `${gymReply === DEFAULT_REPLY ? "Zero didn't mean paid. " : ""}The signed date closed it.`;
  $("#ending").hidden = code !== "CLOSED";
  $("#status-time").textContent = confirmed ? `Read at ${new Date().toLocaleTimeString()}` : "";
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
    gymReply = result.reply;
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
    return true;
  } catch (error) {
    guidedLog("Guide (prewritten, no AI)", `That did not finish. ${error.message}`);
    return false;
  }
}

async function runStep(step) {
  if (busy || turnRunning) return;
  busy = true;
  document.body.dataset.started = "true";
  drawBusy();
  notice("");
  $(".panel").scrollIntoView({ block: "nearest" });
  try {
    if (step === 3 && !heldStatement()) {
      notice("You have no signed statement yet. Ask the gym for one first.");
      return;
    }
    // Read the record first, so no model can delay or change the status.
    const status = step === 4 ? await readStatus() : null;
    const before = heldStatement();
    let worked;
    if (guidedMode()) worked = await runGuided(step, status);
    else if (assistant) worked = await assistant.run(step, STEP_MESSAGES[step]);
    else throw new Error("The assistant could not load. Choose the guided run.");
    if (step === 2) worked = Boolean(heldStatement()) && heldStatement() !== before;
    if (step === 4) worked = Boolean(status);
    if (worked) finish(step);
    else notice(RETRY[step]);
  } catch (error) {
    notice(error.message);
  } finally {
    busy = false;
    drawHeld();
    drawBusy();
  }
}

// After a message in the visitor's own words, the page looks at what happened. It reads the
// record itself, so the status never comes from the assistant's text.
async function afterTyped(readCase) {
  busy = true;
  drawBusy();
  const answer = lastAnswer();
  if (answer.ok) finish(answer.step);
  if (readCase && await readStatus()) finish(4);
  busy = false;
  drawHeld();
  drawBusy();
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
    takeOver: (message) => {
      const step = Number(Object.keys(STEP_MESSAGES).find((key) => STEP_MESSAGES[key] === message));
      if (!step || busy) return false;
      $("#ns-input").value = "";
      runStep(step);
      return true;
    },
    onBusy: (running, { typed, readCase }) => {
      turnRunning = running;
      if (running) { document.body.dataset.started = "true"; if (typed) notice(""); }
      drawBusy();
      drawHeld();
      if (!running && typed) afterTyped(readCase);
      if (!running) setTimeout(showLatest, 60); // after the runtime has scrolled to the end
    },
    onAnswer: drawExchange,
    onModelFailure: () => { $("#model-help").hidden = false; },
  });
  try {
    await loading.start();
    assistant = loading;
    $("#assistant-status").hidden = true;
    $("#key-offer").hidden = !assistant.scripted;
    $("#ns-newchat").addEventListener("click", () => setTimeout(drawHeld));
    $("#ns-devtoggle").addEventListener("click", () => {
      $("#story").open = true;
      $('[data-ns-slot="agents"]').scrollIntoView({ block: "center" });
    });
    keepAtEnd($("#ns-msgs"));
    drawMode();
  } catch (error) {
    console.error("Assistant startup failed", error);
    $("#assistant-status").textContent = "Your assistant could not load. You can still use the guided run, under \"Try another story\".";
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
  $("#headline").textContent = "You are Maya. You say you paid your last gym bill.";
  $("#story-note").textContent = `This story: ${SITUATIONS.find((one) => one.id === situation).label.toLowerCase()}.`;
}

// Suggested messages sit above the typing box, or below the log in the guided run.
function drawMode() {
  $("#guided").hidden = !guidedMode();
  const typing = $(".ns-inputbar");
  if (typing && !guidedMode()) typing.before($("#ask"));
  else $(".panel").append($("#ask"));
}

// The assistant's reply can push the company's own words out of a small screen, so the
// conversation stops at the newest card when both do not fit.
function showLatest() {
  const messages = $("#ns-msgs");
  const latest = [...messages.children].findLast((one) => one.matches(".exchange, .ns-msg.user"));
  if (!latest?.matches(".exchange")) return;
  const hidden = messages.getBoundingClientRect().top + 8 - latest.getBoundingClientRect().top;
  if (hidden > 0) messages.scrollTop -= hidden;
}

// Keeps the newest message in view when the space below it changes.
function keepAtEnd(messages) {
  let atEnd = true;
  messages.addEventListener("scroll", () => { atEnd = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 40; });
  new ResizeObserver(() => { if (atEnd) messages.scrollTop = messages.scrollHeight; }).observe(messages);
}

$("#situation").replaceChildren(...SITUATIONS.map(({ id, label }) => new Option(label, id)));
$("#gym-reply").value = DEFAULT_REPLY;
$("#mode-assistant").checked = true;
for (const button of stepButtons) {
  button.textContent = STEP_MESSAGES[button.dataset.step];
  button.addEventListener("click", () => { $("#again").open = false; runStep(Number(button.dataset.step)); });
}
for (const radio of document.querySelectorAll("[name=mode]")) radio.addEventListener("change", drawMode);
$("#new-case").addEventListener("click", newCase);
$("#use-guided").addEventListener("click", () => { $("#mode-guided").checked = true; drawMode(); $("#model-help").hidden = true; });
for (const button of [$("#add-key"), $("#use-key")]) button.addEventListener("click", openKeySettings);
drawBusy();
drawMode();
await Promise.all([loadCase(), loadAssistant()]);
busy = false;
drawHeld();
drawBusy();
