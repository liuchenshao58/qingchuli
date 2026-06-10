export type ImageMime = "image/jpeg" | "image/png" | "image/webp";

export interface ResizeOptions {
  mode: "pixels" | "percent" | "longest";
  width: number;
  height: number;
  percent: number;
  longest: number;
  lockRatio: boolean;
  allowUpscale: boolean;
}

export interface ImageProcessOptions {
  mime: ImageMime;
  quality: number;
  background: string;
  resize?: ResizeOptions;
}

export interface ProcessedImage {
  blob: Blob;
  width: number;
  height: number;
}

interface DrawableImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  dispose: () => void;
}

export function calculateResizeDimensions(
  sourceWidth: number,
  sourceHeight: number,
  options: ResizeOptions
): { width: number; height: number } {
  const safe = (value: number, fallback: number) =>
    Number.isFinite(value) && value > 0 ? Math.round(value) : fallback;

  let width = sourceWidth;
  let height = sourceHeight;

  if (options.mode === "percent") {
    const ratio = Math.max(1, safe(options.percent, 100)) / 100;
    width = Math.round(sourceWidth * ratio);
    height = Math.round(sourceHeight * ratio);
  } else if (options.mode === "longest") {
    const longest = safe(options.longest, Math.max(sourceWidth, sourceHeight));
    const ratio = longest / Math.max(sourceWidth, sourceHeight);
    width = Math.round(sourceWidth * ratio);
    height = Math.round(sourceHeight * ratio);
  } else if (options.lockRatio) {
    width = safe(options.width, sourceWidth);
    height = Math.round(width * (sourceHeight / sourceWidth));
  } else {
    width = safe(options.width, sourceWidth);
    height = safe(options.height, sourceHeight);
  }

  if (!options.allowUpscale) {
    const downscale = Math.min(1, sourceWidth / width, sourceHeight / height);
    width = Math.round(width * downscale);
    height = Math.round(height * downscale);
  }

  return {
    width: Math.max(1, width),
    height: Math.max(1, height)
  };
}

async function loadDrawable(file: File): Promise<DrawableImage> {
  if ("createImageBitmap" in window) {
    const bitmap = await createImageBitmap(file);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      dispose: () => bitmap.close()
    };
  }

  const url = URL.createObjectURL(file);
  const image = new Image();
  image.decoding = "async";
  image.src = url;
  await image.decode();
  return {
    source: image,
    width: image.naturalWidth,
    height: image.naturalHeight,
    dispose: () => URL.revokeObjectURL(url)
  };
}

export async function readImageDimensions(file: File): Promise<{ width: number; height: number }> {
  const image = await loadDrawable(file);
  const dimensions = { width: image.width, height: image.height };
  image.dispose();
  return dimensions;
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: ImageMime, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("浏览器无法生成这张图片。"))),
      mime,
      quality
    );
  });
}

export async function processImage(
  file: File,
  options: ImageProcessOptions
): Promise<ProcessedImage> {
  const image = await loadDrawable(file);
  const dimensions = options.resize
    ? calculateResizeDimensions(image.width, image.height, options.resize)
    : { width: image.width, height: image.height };
  const canvas = document.createElement("canvas");
  canvas.width = dimensions.width;
  canvas.height = dimensions.height;
  const context = canvas.getContext("2d", { alpha: options.mime !== "image/jpeg" });
  if (!context) {
    image.dispose();
    throw new Error("当前浏览器无法创建图片处理画布。");
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  if (options.mime === "image/jpeg") {
    context.fillStyle = options.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(image.source, 0, 0, canvas.width, canvas.height);

  try {
    const blob = await canvasToBlob(canvas, options.mime, options.quality);
    return { blob, ...dimensions };
  } finally {
    image.dispose();
    canvas.width = 1;
    canvas.height = 1;
  }
}

export function extensionForMime(mime: ImageMime): "jpg" | "png" | "webp" {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  return "webp";
}
