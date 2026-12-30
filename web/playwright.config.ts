import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "../node_modules/.cache/dashboard-e2e-results",
  globalSetup: "./e2e/build.ts",
  fullyParallel: true,
  workers: 6,
  timeout: 30_000,
  reporter: "list",
  use: { serviceWorkers: "allow", locale: "en-US", trace: "off", video: "off" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "webkit", use: { ...devices["iPhone 15"] } },
  ],
});
