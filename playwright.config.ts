import { defineConfig } from '@playwright/test'
const url = process.env.TEST_SITE
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  retries: 0,
  timeout: 45000,
  workers: 2,
  use: {
    baseURL: url || 'http://127.0.0.1:4198/',
    browserName: 'chromium',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: url
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --port 4198 --strictPort',
        url: 'http://127.0.0.1:4198/',
        reuseExistingServer: false,
      },
})
