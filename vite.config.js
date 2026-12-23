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
  test: { environment: 'jsdom', include: ['test/**/*.test.js'] },
})
