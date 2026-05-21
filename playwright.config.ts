import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";

const chromeExecutable = [
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable"
].find((path): path is string => Boolean(path && existsSync(path)));

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:4321",
    trace: "on-first-retry",
    permissions: ["clipboard-read", "clipboard-write"]
  },
  webServer: {
    command: "npm run dev -- --port 4321",
    url: "http://127.0.0.1:4321/web-tools/",
    reuseExistingServer: true,
    timeout: 120_000
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: chromeExecutable ? { executablePath: chromeExecutable } : undefined
      }
    }
  ]
});
