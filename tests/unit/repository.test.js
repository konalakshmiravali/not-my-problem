import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it, vi } from "vitest";
import { COLLECTOR_RECORDS } from "@not-my-problem/demo-cases/collector-records.js";
import { GYM_RECORDS } from "@not-my-problem/demo-cases/gym-records.js";
import { SITUATIONS } from "@not-my-problem/demo-cases/situations.js";
import fixtures from "@not-my-problem/payment-statement/fixtures.json";
import { ROOT } from "../../scripts/lib/settings.js";
import { decide } from "../../sites/collector/src/decide.js";

const run = promisify(execFile);
const VENDOR = path.join(ROOT, "vendor/agentic-web");

describe("vendored runtime", () => {
  it("matches the pinned commit, with no file added or missing", async () => {
    const listed = new Map((await readFile(path.join(VENDOR, "CHECKSUMS"), "utf8")).trim().split("\n").map((line) => line.split(/\s+\.\//).reverse()));
    const found = (await readdir(VENDOR, { recursive: true, withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => path.relative(VENDOR, path.join(entry.parentPath, entry.name)))
      .filter((name) => !["CHECKSUMS", "SOURCE.md"].includes(name));
    expect(found.sort()).toEqual([...listed.keys()].sort());
    for (const [name, sum] of listed) {
      expect(createHash("sha256").update(await readFile(path.join(VENDOR, name))).digest("hex"), name).toBe(sum);
    }
  });
});

describe("visitor's saved key", () => {
  it("is copied to a cookie only on this computer, never on a hosted site", async () => {
    const { canUseByokCookie } = await import("../../vendor/agentic-web/skills/agentify-website/runtime/byok.js");
    try {
      vi.stubGlobal("location", new URL("http://127.0.0.1:8801/"));
      expect(canUseByokCookie()).toBe(true);
      vi.stubGlobal("location", new URL("https://nmp-case.someone.workers.dev/"));
      expect(canUseByokCookie()).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("repository", () => {
  it("holds no private signing key", async () => {
    const { stdout } = await run("git", ["ls-files", "-co", "--exclude-standard"], { cwd: ROOT });
    const files = stdout.trim().split("\n").filter((name) => !name.startsWith("vendor/") && name !== "package-lock.json");
    const holders = [];
    for (const name of files) {
      const text = await readFile(path.join(ROOT, name), "utf8").catch(() => "");
      if (/"d"\s*:\s*"[A-Za-z0-9_-]{40,}"/.test(text) || /BEGIN (EC )?PRIVATE KEY/.test(text.replaceAll("(EC )?", ""))) holders.push(name);
    }
    expect(holders.filter((name) => name !== "tests/unit/repository.test.js")).toEqual([]);
  });

  it("ignores local keys", async () => {
    const { stdout } = await run("git", ["check-ignore", ".keys/local.json", "dist/local/gym/.dev.vars"], { cwd: ROOT });
    expect(stdout.trim().split("\n")).toHaveLength(2);
  });
});

describe("made-up situations", () => {
  const outcome = ({ id, membership }) => decide(GYM_RECORDS[membership], COLLECTOR_RECORDS[id]).code;

  it("gives each situation its own row of the decision table", () => {
    expect(Object.fromEntries(SITUATIONS.map((one) => [one.id, outcome(one)]))).toEqual({
      "paid-before-sale": "PAID_BEFORE_SALE",
      "no-payment": "NO_PAYMENT_RECORD",
      pending: "PAYMENT_PENDING",
      reversed: "PAYMENT_REVERSED",
      partial: "AMOUNT_NOT_COVERED",
      "same-day": "CLEARED_ON_SALE_DATE",
      "after-sale": "CLEARED_AFTER_SALE",
      "different-account": "PAYMENT_UNDER_REVIEW",
    });
  });

  it("covers the remaining rows with fixtures", () => {
    const covered = new Set([...SITUATIONS.map(outcome), ...fixtures.map((one) => one.expected.decision).filter(Boolean)]);
    expect([...covered].sort()).toEqual(["ACCOUNT_MISMATCH", "AMOUNT_NOT_COVERED", "CLEARED_AFTER_SALE", "CLEARED_ON_SALE_DATE", "NO_PAYMENT_RECORD", "PAID_BEFORE_SALE", "PAYMENT_PENDING", "PAYMENT_REVERSED", "PAYMENT_UNDER_REVIEW", "SALE_DATE_MISMATCH"]);
  });

  it("keeps gym-only facts out of the collector's and public records", () => {
    const text = JSON.stringify([COLLECTOR_RECORDS, SITUATIONS]);
    expect(text).not.toContain("GYM-1018");
    expect(text).not.toContain("cleared");
  });
});

describe("statement kit README", () => {
  it("has an example that runs as written", async () => {
    const readme = await readFile(path.join(ROOT, "packages/payment-statement/README.md"), "utf8");
    const code = readme.match(/```js\n([\s\S]*?)```/)[1];
    const promised = readme.match(/This prints `([^`]+)`/)[1];
    const folder = await mkdtemp(path.join(ROOT, "tests/.readme-"));
    try {
      await writeFile(path.join(folder, "example.js"), code);
      const { stdout } = await run(process.execPath, [path.join(folder, "example.js")]);
      expect(stdout.trim()).toBe(promised);
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });
});
