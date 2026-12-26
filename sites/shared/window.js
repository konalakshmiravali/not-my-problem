// The confirmation page a company shows in its own window when another site's assistant
// asks for something. The build copies this file into the gym's and collector's bridges.

export function element(tag, text = "", props = {}) {
  const node = Object.assign(document.createElement(tag), props);
  node.textContent = text;
  return node;
}

/**
 * Shows a form and waits for the visitor.
 *
 * @param {object} page
 * @param {string} page.company
 * @param {string} page.title
 * @param {string} page.intro
 * @param {[string, string][]} page.facts Label and value pairs to check before confirming.
 * @param {{name: string, label: string, value: string, hint?: string}[]} [page.fields]
 * @param {string} page.confirmLabel
 * @param {(values: Record<string, string>) => Promise<{error: string} | {result: object}>} page.confirm
 * @returns {Promise<object>} The confirm result, or ok false when the visitor cancels.
 */
export function askInWindow({ company, title, intro, facts, fields = [], confirmLabel, confirm }) {
  document.title = company;
  for (const file of ["../base.css", "../theme.css"]) {
    document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL(file, import.meta.url).href }));
  }
  // The runtime's bridge page has no viewport setting, so phones would show it zoomed out.
  document.head.append(Object.assign(document.createElement("meta"), { name: "viewport", content: "width=device-width, initial-scale=1" }));
  document.body.className = "company-window";
  const main = document.createElement("main");
  const list = element("dl", "", { className: "facts" });
  for (const [label, value] of facts) list.append(element("dt", label), element("dd", value));
  const form = element("form", "", { noValidate: true, className: "card sheet" });
  form.append(list);
  for (const field of fields) {
    const label = element("label", field.label);
    const input = element("input", "", { name: field.name, value: field.value, autocomplete: "off", id: `field-${field.name}` });
    label.htmlFor = input.id;
    form.append(label, input);
    if (field.hint) {
      const hint = element("p", field.hint, { className: "hint", id: `hint-${field.name}` });
      input.setAttribute("aria-describedby", hint.id);
      form.append(hint);
    }
  }
  const error = element("p", "", { className: "error", hidden: true });
  error.setAttribute("role", "alert");
  const submit = element("button", confirmLabel, { type: "submit", id: "confirm" });
  const cancel = element("button", "Cancel", { type: "button", id: "cancel", className: "secondary" });
  const buttons = element("div", "", { className: "buttons" });
  buttons.append(submit, cancel);
  form.append(error, buttons);
  main.append(element("h1", title), element("p", intro), form);
  document.body.append(element("header", company), main);
  submit.focus();

  return new Promise((resolve) => {
    const finish = (heading, result) => {
      main.replaceChildren(element("h1", heading), element("p", "You can close this window."));
      resolve(result);
    };
    cancel.addEventListener("click", () => finish("Cancelled", { ok: false, reason: `The visitor cancelled in ${company}'s window. Nothing was done.` }));
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      submit.disabled = true;
      cancel.disabled = true;
      error.hidden = true;
      let outcome;
      try {
        outcome = await confirm(Object.fromEntries(new FormData(form)));
      } catch {
        outcome = { error: `${company} did not answer. Try again.` };
      }
      if (outcome.result) return finish("Done", outcome.result);
      error.textContent = outcome.error;
      error.hidden = false;
      submit.disabled = false;
      cancel.disabled = false;
    });
  });
}

export async function postJson(url, body) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { status: response.status, body: await response.json() };
}
