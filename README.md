# 轻处理

轻处理是一个隐私优先的本地文件工具箱。图片和 PDF 全部在浏览器中处理，不上传文件、不需要账号，也不接入第三方统计。

## 已有工具

- 图片压缩：JPG、PNG、WebP 批量压缩与体积对比
- 图片改尺寸：像素、百分比、最长边，默认不放大
- 图片转格式：JPG、PNG、WebP 互转，透明图转 JPG 可设置背景色
- PDF 合并：多文件拖动或按钮排序
- PDF 拆分：按页码提取或逐页拆分
- PDF 转图片：JPG / PNG，支持 1x、1.5x、2x 清晰度

## 本地开发

要求 Node.js 22 或更新版本。

```bash
npm install
npm run dev
```

默认开发地址为 `http://localhost:4321`。

## 质量检查

```bash
npm run check
npm test
npm run build
```

首次运行端到端测试前安装 Chromium：

```bash
npx playwright install chromium
npm run test:e2e
```

生产构建完成后，可单独验证 PWA 离线工具页：

```bash
npm run build
npm run test:pwa
```

## 静态部署

运行 `npm run build` 后，将 `dist/` 目录部署到任意支持静态文件的网站托管服务。为了让 PWA 和离线缓存正常工作，生产环境必须使用 HTTPS。

上线前需要修改：

1. `astro.config.mjs` 中的 `site`
2. `src/config.ts` 中的 `url` 和联系邮箱
3. 根据实际域名完成 DNS、HTTPS，以及中国大陆地区需要的备案流程

## 隐私与限制

- 图片最多 20 张，单张不超过 25MB。
- PDF 总大小不超过 100MB，总页数不超过 500 页。
- 不支持加密 PDF、HEIC、OCR、Office 转换和云端历史。
- PDF 合并或拆分以页面内容为主，书签、附件、表单等交互结构不保证保留。
- PWA 仅缓存站点代码和处理模块，不缓存用户选择的文件或输出结果。
