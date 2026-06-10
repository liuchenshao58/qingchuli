import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

await mkdir("test-results", { recursive: true });
const browser = await chromium.launch({ headless: true });

try {
  const desktop = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1
  });
  await desktop.goto("http://127.0.0.1:4321/", { waitUntil: "networkidle" });
  await desktop.screenshot({ path: "test-results/home-desktop.png", fullPage: true });

  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1
  });
  await mobile.goto("http://127.0.0.1:4321/tools/image-compress/", {
    waitUntil: "networkidle"
  });
  await mobile.screenshot({ path: "test-results/tool-mobile.png", fullPage: true });
} finally {
  await browser.close();
}
