import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  workers: 2,
  timeout: 60000,
  expect: { timeout: 15000 },
  reporter: 'list',
  use: {
    baseURL: process.env.ARCADE_ORIGIN ?? 'http://127.0.0.1:4340',
    viewport: { width: 440, height: 956 },
    hasTouch: true,
    deviceScaleFactor: 3,
    trace: process.env.CI ? 'off' : 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        isMobile: true,
        launchOptions: { args: ['--mute-audio'] },
        ...(process.env.CI ? {} : { channel: 'chrome' }),
      },
    },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: process.env.ARCADE_ORIGIN
    ? undefined
    : {
        command: 'npm run dev',
        url: 'http://127.0.0.1:4340',
        reuseExistingServer: !process.env.CI,
        timeout: 60000,
        env: { WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG_PATH: '/tmp/small-worlds-preview.log' },
      },
});
