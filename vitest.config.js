import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { COLLECTOR, GYM } from "./packages/demo-cases/src/companies.js";
import { createKeyPair } from "./scripts/lib/keys.js";

// A new key for each run. It is never saved.
const keys = await createKeyPair("workers-test");
const companies = {
  main: "./sites/collector/src/worker.js",
  miniflare: {
    compatibilityDate: "2026-12-01",
    durableObjects: { CASES: { className: "CaseRecord", useSQLite: true } },
    bindings: {
      COLLECTOR_ID: COLLECTOR.id,
      TRUSTED_ISSUERS: { [GYM.id]: { [keys.keyName]: keys.publicKey } },
      GYM_KEY_NAME: keys.keyName,
      GYM_PUBLIC_KEY: keys.publicKey,
      GYM_SIGNING_KEY: JSON.stringify(keys.privateKey),
    },
  },
};

// The build copies this file beside the case page's own modules.
const alias = [{ find: /^\.\/companies\.js$/, replacement: fileURLToPath(new URL("./packages/demo-cases/src/companies.js", import.meta.url)) }];

const workers = (name, options, include) => ({
  plugins: [cloudflareTest(options)],
  resolve: { alias },
  test: { name: { label: name, color: "yellow" }, include },
});

export default defineConfig({
  test: {
    projects: [
      { resolve: { alias }, test: { name: "unit", include: ["tests/unit/**/*.test.js", "tests/shared/**/*.test.js"], environment: "node", testTimeout: 60_000 } },
      workers("workers", companies, ["tests/shared/**/*.test.js", "tests/workers/**/*.test.js"]),
      {
        test: {
          name: "browser",
          include: ["tests/browser/**/*.test.js"],
          environment: "node",
          globalSetup: ["tests/browser/setup.js"],
          testTimeout: 60_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
