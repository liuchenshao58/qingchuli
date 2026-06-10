import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/pwa",
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:4321",
    serviceWorkers: "allow"
  },
  webServer: {
    command: "node ./node_modules/astro/bin/astro.mjs preview --host 127.0.0.1",
    url: "http://127.0.0.1:4321",
    reuseExistingServer: true,
    env: {
      ASTRO_TELEMETRY_DISABLED: "1"
    }
  },
  projects: [
    {
      name: "pwa-chromium",
      use: { ...devices["Desktop Chrome"] }
    }
  ]
});
