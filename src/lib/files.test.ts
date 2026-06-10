import { describe, expect, it } from "vitest";
import {
  baseName,
  formatBytes,
  replaceExtension,
  uniqueName,
  validateImageFiles,
  validatePdfFiles
} from "./files";

describe("file helpers", () => {
  it("formats byte values", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(12 * 1024 * 1024)).toBe("12 MB");
  });

  it("builds safe output names", () => {
    expect(baseName("photo.final.png")).toBe("photo.final");
    expect(replaceExtension("photo.png", "webp")).toBe("photo.webp");
    const used = new Set<string>();
    expect(uniqueName("page.png", used)).toBe("page.png");
    expect(uniqueName("page.png", used)).toBe("page-2.png");
  });

  it("validates image types and limits", () => {
    expect(validateImageFiles([new File(["x"], "a.jpg", { type: "image/jpeg" })])).toBeNull();
    expect(validateImageFiles([new File(["x"], "a.gif", { type: "image/gif" })])).toContain("不是支持");
  });

  it("validates PDFs", () => {
    expect(validatePdfFiles([new File(["x"], "a.pdf", { type: "application/pdf" })], true)).toBeNull();
    expect(validatePdfFiles([new File(["x"], "a.txt", { type: "text/plain" })])).toContain("不是 PDF");
  });
});
