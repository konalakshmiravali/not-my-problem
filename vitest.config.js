import { defineConfig } from "vitest/config";
import { cloudflareTest } from "@cloudflare/vitest-plugin";

const workers = (name, options, include) => ({
  plugins: [cloudflareTest(options)],
  test: { name: { label: name, color: "yellow" }, include },
});

export default defineConfig({
  test: {
    projects: [
      { test: { name: "unit", include: ["tests/unit/**/*.test.js", "tests/shared/**/*.test.js"], environment: "node", testTimeout: 60_000 } },
      workers("workers", { miniflare: { compatibilityDate: "2026-12-01" } }, ["tests/shared/**/*.test.js"]),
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
