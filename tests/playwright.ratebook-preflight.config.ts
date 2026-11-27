import { join } from "node:path";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e/ratebook-preflight",
  outputDir: join(__dirname, "../../qa-artifacts/ratebook-preflight"),
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: { timeout: 30_000 },
  reporter: "list",
  use: { browserName: "chromium" },
});
