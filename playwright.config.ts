import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  retries: 0,
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:4321",
    trace: "on-first-retry"
  },
  webServer: {
    command: "node ./node_modules/astro/bin/astro.mjs dev --host 127.0.0.1",
    url: "http://127.0.0.1:4321",
    reuseExistingServer: true,
    env: {
      ASTRO_TELEMETRY_DISABLED: "1"
    }
  },
  projects: [
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"] }
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] }
    }
  ]
});
