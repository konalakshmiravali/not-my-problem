// Keeps each result as it arrives. A run's folder is named after everything that could
// change its answers, so results from different versions never mix.
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { report } from "./report.js";

export class Progress {
  static async open(root, about, items) {
    const fingerprint = createHash("sha256").update(JSON.stringify([about, items])).digest("hex");
    const folder = path.join(root, `${about.set}-${fingerprint.slice(0, 10)}`);
    const saved = await read(folder);
    return new Progress(folder, saved || { about, items, results: {}, unanswered: {}, confirmed: null });
  }

  static async load(folder) {
    const saved = await read(folder);
    if (!saved) throw new Error(`There is no saved run in ${folder}.`);
    return new Progress(folder, saved);
  }

  constructor(folder, data) {
    this.folder = folder;
    this.data = data;
  }

  get left() {
    return this.data.items.filter(({ id }) => !this.data.results[id]);
  }

  // An answered reply is never replaced, so a wrong answer cannot be retried into a pass.
  async answered(id, result) {
    if (this.data.results[id]) throw new Error(`Reply ${id} already has an answer.`);
    this.data.results[id] = result;
    delete this.data.unanswered[id];
    await this.save();
  }

  async notAnswered(id, reason) {
    this.data.unanswered[id] = reason;
    await this.save();
  }

  async confirm(verdict) {
    if (this.left.length) throw new Error(`${this.left.length} replies have no answer yet. Finish the run first.`);
    this.data.confirmed = verdict;
    await this.save();
  }

  async save() {
    await mkdir(this.folder, { recursive: true });
    const file = path.join(this.folder, "progress.json");
    await writeFile(`${file}.new`, `${JSON.stringify(this.data, null, 2)}\n`);
    await rename(`${file}.new`, file);
    await writeFile(path.join(this.folder, "report.md"), report(this.data));
  }
}

async function read(folder) {
  try {
    return JSON.parse(await readFile(path.join(folder, "progress.json"), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
