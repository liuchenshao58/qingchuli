import { describe, expect, it } from "vitest";
import { calculateResizeDimensions, extensionForMime } from "./image";

const baseOptions = {
  mode: "pixels" as const,
  width: 1000,
  height: 1000,
  percent: 50,
  longest: 1200,
  lockRatio: true,
  allowUpscale: false
};

describe("image sizing", () => {
  it("keeps aspect ratio for pixel width", () => {
    expect(calculateResizeDimensions(2000, 1000, baseOptions)).toEqual({ width: 1000, height: 500 });
  });

  it("does not upscale unless enabled", () => {
    expect(calculateResizeDimensions(800, 400, { ...baseOptions, width: 1600 })).toEqual({
      width: 800,
      height: 400
    });
  });

  it("supports percentage and longest edge modes", () => {
    expect(
      calculateResizeDimensions(1200, 600, { ...baseOptions, mode: "percent", percent: 50 })
    ).toEqual({ width: 600, height: 300 });
    expect(
      calculateResizeDimensions(1200, 600, { ...baseOptions, mode: "longest", longest: 300 })
    ).toEqual({ width: 300, height: 150 });
  });

  it("maps MIME types to extensions", () => {
    expect(extensionForMime("image/jpeg")).toBe("jpg");
    expect(extensionForMime("image/webp")).toBe("webp");
  });
});
