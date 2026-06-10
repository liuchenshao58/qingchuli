import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import AstroPWA from "@vite-pwa/astro";

export default defineConfig({
  site: "https://qingchuli.example",
  output: "static",
  trailingSlash: "always",
  integrations: [
    react(),
    sitemap(),
    AstroPWA({
      registerType: "prompt",
      experimental: {
        directoryAndTrailingSlashHandler: true
      },
      includeAssets: ["favicon.svg", "icon.svg"],
      manifest: {
        name: "轻处理 - 本地文件工具箱",
        short_name: "轻处理",
        description: "文件不上传的图片与 PDF 处理工具箱",
        lang: "zh-CN",
        theme_color: "#0f766e",
        background_color: "#f6faf9",
        display: "standalone",
        start_url: "/",
        icons: [
          {
            src: "/icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any"
          },
          {
            src: "/icon-maskable.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "maskable"
          }
        ]
      },
      workbox: {
        navigateFallback: "/",
        globPatterns: ["**/*.{html,js,css,svg,woff2}"],
        globIgnores: ["404.html"],
        cleanupOutdatedCaches: true,
        clientsClaim: true
      }
    })
  ],
  vite: {
    build: {
      target: "es2022"
    }
  }
});
