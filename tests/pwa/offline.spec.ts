import { expect, test } from "@playwright/test";

test("cached tool pages remain available offline", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) throw new Error("Service worker is unavailable");
    await navigator.serviceWorker.ready;
  });

  await page.goto("/tools/image-compress/");
  await expect(page.locator('[data-testid="image-compress-workbench"]')).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "图片压缩" })).toBeVisible();
  await expect(page.locator('[data-testid="image-compress-workbench"]')).toBeVisible();
});
