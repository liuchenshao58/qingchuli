import { describe, expect, it } from "vitest";
import { allPageIndexes, describePageSelection, parsePageRanges } from "./pdf";

describe("PDF page ranges", () => {
  it("parses ranges, single pages and Chinese separators", () => {
    expect(parsePageRanges("1-3，5, 3", 6)).toEqual([0, 1, 2, 4]);
  });

  it("rejects invalid and out-of-range values", () => {
    expect(() => parsePageRanges("4-2", 5)).toThrow("起始页");
    expect(() => parsePageRanges("6", 5)).toThrow("超出");
    expect(() => parsePageRanges("abc", 5)).toThrow("无法识别");
  });

  it("creates all page indexes and descriptions", () => {
    expect(allPageIndexes(3)).toEqual([0, 1, 2]);
    expect(describePageSelection([2])).toBe("第 3 页");
    expect(describePageSelection([0, 1])).toBe("2 页");
  });
});
