import { defineConfig, devices } from '@playwright/test'

const desktop = { viewport: { width: 1440, height: 900 } }
const everywhere = /(journey|browse|a11y)\.spec/

/** 對真的網站跑，見 README.md 的「瀏覽器測試」。預設是正式網址；付款只走綠界測試環境。 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 90_000,
  expect: { timeout: 12_000 },
  reporter: [['list'], ['json', { outputFile: 'test-results/report.json' }]],
  use: {
    baseURL: process.env.E2E_URL ?? 'https://doupu-frontend.vercel.app',
    locale: 'zh-TW',
    timezoneId: 'Asia/Taipei',
    actionTimeout: 15_000,
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chrome', use: { channel: 'chrome', ...desktop } },
    { name: 'safari', testMatch: everywhere, use: { browserName: 'webkit', ...desktop } },
    { name: 'firefox', testMatch: everywhere, use: { browserName: 'firefox', ...desktop } },
    { name: 'iphone', testMatch: everywhere, use: devices['iPhone 15'] },
    { name: 'android', testMatch: everywhere, use: { ...devices['Pixel 7'], channel: 'chrome' } },
  ],
})
