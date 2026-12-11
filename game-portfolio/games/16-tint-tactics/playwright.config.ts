import { defineConfig } from '@playwright/test';
const port = process.env.TINT_PORT || '4325';
const origin = 'http://127.0.0.1:' + port;
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  testIgnore: '**/determinism.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  expect: { timeout: 8000 },
  reporter: [
    ['list'],
    ['json', { outputFile: 'evidence/browser-results.json' }],
  ],
  use: {
    baseURL: origin,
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
        launchOptions: {
          args: ['--mute-audio'],
          executablePath: process.env.CHROMIUM_PATH,
        },
        ...(process.env.CI || process.env.CHROMIUM_PATH
          ? {}
          : { channel: 'chrome' }),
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
    command: `npm run preview -- --port ${port} --strictPort`,
    url: origin,
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
