import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

/** 支援的瀏覽器都能讀 woff2，拿掉字型套件附的舊格式，CSS 和產出檔都小一半 */
const woff2Only = {
  name: 'woff2-only',
  enforce: 'pre',
  transform(code, id) {
    if (id.includes('@fontsource') && id.endsWith('.css')) {
      return code.replace(/,\s*url\([^)]+\.woff\)\s*format\(['"]woff['"]\)/g, '')
    }
  },
}

export default defineConfig({
  plugins: [woff2Only, vue(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173, strictPort: true },
  worker: { format: 'es' },
  // 2022 年春天以後的瀏覽器。沒設的話 @media (width >= 48rem) 會原樣輸出，iOS 16.3 以前看不懂，手機版面會跑掉
  build: { target: ['chrome99', 'edge99', 'safari15.4', 'ios15.4', 'firefox97'] },
  test: { environment: 'jsdom', include: ['test/**/*.test.js'] },
})
