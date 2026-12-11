import { defineConfig } from '@playwright/test';
const port = Number(process.env.LUCKY_TEST_PORT || 4322);
const baseURL = `http://127.0.0.1:${port}`;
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
    baseURL,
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
          executablePath: process.env.CHROMIUM,
        },
        ...(process.env.CI || process.env.CHROMIUM
          ? {}
          : { channel: 'chrome' }),
      },
    },
    {
      name: 'webkit',
      use: {
        browserName: 'webkit',
        launchOptions: {
          env: {
            ...process.env,
            GST_AUDIO_SINK: 'fakesink',
            WEBKIT_GST_AUDIO_SINK: 'fakesink',
          },
        },
      },
    },
  ],
  webServer: {
    command: `npm run preview -- --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
