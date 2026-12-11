import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  expect: { timeout: 8000 },
  reporter: [['list'], ['json', { outputFile: 'evidence/browser-results.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:4313',
    viewport: { width: 440, height: 956 },
    hasTouch: true,
    deviceScaleFactor: 2,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        ...(!process.env.CI && !process.env.CHROMIUM_PATH ? { channel: 'chrome' } : {}),
        launchOptions: { args: ['--mute-audio'], executablePath: process.env.CHROMIUM_PATH },
      },
    },
    {
      name: 'webkit',
      use: {
        browserName: 'webkit',
        launchOptions: { env: { ...process.env, GST_AUDIO_SINK: 'fakesink' } },
      },
    },
  ],
  webServer: {
    command: 'npm run preview -- --port 4313 --strictPort',
    url: 'http://127.0.0.1:4313',
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
