import JSZip from "jszip";
import { limits } from "../config";

export interface OutputFile {
  name: string;
  blob: Blob;
  url: string;
  meta?: string;
  warning?: string;
}

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const power = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** power;
  return `${value >= 10 || power === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[power]}`;
}

export function baseName(name: string): string {
  const clean = name.replace(/[/\\]/g, "-");
  const index = clean.lastIndexOf(".");
  return index > 0 ? clean.slice(0, index) : clean;
}

export function replaceExtension(name: string, extension: string): string {
  return `${baseName(name)}.${extension.replace(/^\./, "")}`;
}

export function validateImageFiles(files: File[]): string | null {
  if (files.length === 0) return "请选择至少一张图片。";
  if (files.length > limits.imageCount) return `一次最多处理 ${limits.imageCount} 张图片。`;
  const unsupported = files.find((file) => !IMAGE_TYPES.has(file.type));
  if (unsupported) return `“${unsupported.name}”不是支持的 JPG、PNG 或 WebP 图片。`;
  const oversized = files.find((file) => file.size > limits.imageBytes);
  if (oversized) return `“${oversized.name}”超过 25MB 限制。`;
  return null;
}

export function validatePdfFiles(files: File[], single = false): string | null {
  if (files.length === 0) return "请选择 PDF 文件。";
  if (single && files.length !== 1) return "这个工具一次只能处理一个 PDF。";
  const unsupported = files.find(
    (file) => file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")
  );
  if (unsupported) return `“${unsupported.name}”不是 PDF 文件。`;
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total > limits.pdfBytes) return "PDF 文件总大小不能超过 100MB。";
  return null;
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.rel = "noopener";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export async function createZip(files: Array<Pick<OutputFile, "name" | "blob">>): Promise<Blob> {
  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.name, file.blob);
  }
  return zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: { level: 6 }
  });
}

export function uniqueName(name: string, used: Set<string>): string {
  if (!used.has(name)) {
    used.add(name);
    return name;
  }
  const extensionIndex = name.lastIndexOf(".");
  const stem = extensionIndex > 0 ? name.slice(0, extensionIndex) : name;
  const extension = extensionIndex > 0 ? name.slice(extensionIndex) : "";
  let counter = 2;
  while (used.has(`${stem}-${counter}${extension}`)) counter += 1;
  const result = `${stem}-${counter}${extension}`;
  used.add(result);
  return result;
}
