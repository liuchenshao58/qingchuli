export const siteConfig = {
  name: "轻处理",
  tagline: "文件不上传，处理更轻松",
  description: "免费的本地图片与 PDF 工具箱。无需注册，文件只在你的浏览器中处理。",
  url: "https://qingchuli.example",
  email: "hello@qingchuli.example"
} as const;

export const limits = {
  imageCount: 20,
  imageBytes: 25 * 1024 * 1024,
  pdfBytes: 100 * 1024 * 1024,
  pdfPages: 500
} as const;
