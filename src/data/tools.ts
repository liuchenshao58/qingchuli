export type ToolId =
  | "image-compress"
  | "image-resize"
  | "image-convert"
  | "pdf-merge"
  | "pdf-split"
  | "pdf-to-images";

export interface ToolDefinition {
  id: ToolId;
  href: string;
  group: "图片工具" | "PDF 工具";
  short: string;
  title: string;
  description: string;
  accent: string;
  accepts: string;
  features: string[];
}

export const tools: ToolDefinition[] = [
  {
    id: "image-compress",
    href: "/tools/image-compress/",
    group: "图片工具",
    short: "压",
    title: "图片压缩",
    description: "减小 JPG、PNG、WebP 体积，处理前后清晰对比。",
    accent: "mint",
    accepts: "JPG、PNG、WebP，最多 20 张",
    features: ["批量压缩", "质量可调", "体积对比"]
  },
  {
    id: "image-resize",
    href: "/tools/image-resize/",
    group: "图片工具",
    short: "尺",
    title: "图片改尺寸",
    description: "按像素、百分比或最长边调整图片大小。",
    accent: "blue",
    accepts: "JPG、PNG、WebP，单张不超过 25MB",
    features: ["保持比例", "防止放大", "批量处理"]
  },
  {
    id: "image-convert",
    href: "/tools/image-convert/",
    group: "图片工具",
    short: "转",
    title: "图片转格式",
    description: "在 JPG、PNG、WebP 之间快速转换格式。",
    accent: "violet",
    accepts: "JPG、PNG、WebP，最多 20 张",
    features: ["透明背景处理", "质量可调", "批量下载"]
  },
  {
    id: "pdf-merge",
    href: "/tools/pdf-merge/",
    group: "PDF 工具",
    short: "合",
    title: "PDF 合并",
    description: "调整文件顺序，将多个 PDF 合成一个文件。",
    accent: "amber",
    accepts: "多个 PDF，总计不超过 100MB",
    features: ["拖动排序", "原质合并", "本地完成"]
  },
  {
    id: "pdf-split",
    href: "/tools/pdf-split/",
    group: "PDF 工具",
    short: "拆",
    title: "PDF 拆分",
    description: "按页码范围提取，或将每一页单独保存。",
    accent: "rose",
    accepts: "单个 PDF，最多 500 页",
    features: ["页码范围", "逐页拆分", "ZIP 下载"]
  },
  {
    id: "pdf-to-images",
    href: "/tools/pdf-to-images/",
    group: "PDF 工具",
    short: "图",
    title: "PDF 转图片",
    description: "把 PDF 页面转为高清 JPG 或 PNG 图片。",
    accent: "cyan",
    accepts: "单个 PDF，最多 500 页",
    features: ["JPG / PNG", "三档清晰度", "批量下载"]
  }
];

export const getTool = (id: ToolId) => {
  const tool = tools.find((item) => item.id === id);
  if (!tool) throw new Error(`Unknown tool: ${id}`);
  return tool;
};
