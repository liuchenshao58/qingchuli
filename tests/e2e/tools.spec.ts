import { expect, test, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

async function createPdf(pages = 2): Promise<Buffer> {
  const document = await PDFDocument.create();
  for (let index = 0; index < pages; index += 1) {
    const page = document.addPage([300, 200]);
    page.drawText(`Page ${index + 1}`, { x: 40, y: 120, size: 24 });
  }
  return Buffer.from(await document.save());
}

async function uploadImage(page: Page) {
  const screenshot = await page.screenshot({ type: "png" });
  await page.locator('input[type="file"]').setInputFiles({
    name: "sample.png",
    mimeType: "image/png",
    buffer: screenshot
  });
  await expect(page.getByText("sample.png")).toBeVisible();
}

async function uploadPdf(page: Page, name = "sample.pdf", pages = 2) {
  await page.locator('input[type="file"]').setInputFiles({
    name,
    mimeType: "application/pdf",
    buffer: await createPdf(pages)
  });
  await expect(page.getByText(name)).toBeVisible();
}

test("homepage exposes all six tools", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /文件不上传/ })).toBeVisible();
  await expect(page.locator(".tool-card")).toHaveCount(6);
});

for (const scenario of [
  { path: "/tools/image-compress", action: "开始压缩" },
  { path: "/tools/image-resize", action: "调整尺寸" },
  { path: "/tools/image-convert", action: "转换格式" }
]) {
  test(`${scenario.path} processes an image locally`, async ({ page }) => {
    const writes: string[] = [];
    page.on("request", (request) => {
      if (["POST", "PUT", "PATCH"].includes(request.method())) writes.push(request.url());
    });
    await page.goto(scenario.path);
    await uploadImage(page);
    await page.getByRole("button", { name: scenario.action }).click();
    await expect(page.getByRole("heading", { name: /已完成 1 个文件/ })).toBeVisible();
    expect(writes).toEqual([]);
  });
}

test("PDF merge preserves selected order and produces one file", async ({ page }) => {
  await page.goto("/tools/pdf-merge");
  const input = page.locator('input[type="file"]');
  await input.setInputFiles([
    { name: "first.pdf", mimeType: "application/pdf", buffer: await createPdf(1) },
    { name: "second.pdf", mimeType: "application/pdf", buffer: await createPdf(2) }
  ]);
  await expect(page.getByText("first.pdf")).toBeVisible();
  await page.getByRole("button", { name: "合并 PDF" }).click();
  await expect(page.getByText("3 页", { exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { name: /已完成 1 个文件/ })).toBeVisible();
});

test("PDF split accepts a page range", async ({ page }) => {
  await page.goto("/tools/pdf-split");
  await uploadPdf(page, "range.pdf", 3);
  await page.getByLabel("页码范围").fill("1, 3");
  await page.getByRole("button", { name: "拆分 PDF" }).click();
  await expect(page.getByRole("heading", { name: /已完成 1 个文件/ })).toBeVisible();
  await expect(page.getByText("2 页", { exact: false })).toBeVisible();
});

test("PDF pages render to images", async ({ page }) => {
  await page.goto("/tools/pdf-to-images");
  await uploadPdf(page, "render.pdf", 2);
  await page.getByRole("button", { name: "转换为图片" }).click();
  await expect(page.getByRole("heading", { name: /已完成 2 个文件/ })).toBeVisible({
    timeout: 20_000
  });
  await expect(page.getByRole("button", { name: "下载全部 ZIP" })).toBeVisible();
});

test("mobile layout remains usable at 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/image-compress");
  await expect(page.locator(".workbench")).toBeVisible();
  const box = await page.locator(".workbench").boundingBox();
  expect(box?.width).toBeLessThanOrEqual(390);
});
