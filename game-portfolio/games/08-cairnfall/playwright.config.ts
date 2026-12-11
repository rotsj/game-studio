import { defineConfig } from '@playwright/test';
const port = process.env.CAIRNFALL_PORT || '4317';
const url = 'http://127.0.0.1:' + port;
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  testIgnore: '**/determinism.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  expect: { timeout: 8000 },
  reporter: [['list'], ['json', { outputFile: 'evidence/browser-results.json' }]],
  use: {
    baseURL: url,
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
        launchOptions: { args: ['--mute-audio'] },
        ...(process.env.CI ? {} : { channel: 'chrome' }),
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
    command: 'npm run preview -- --port ' + port + ' --strictPort',
    url,
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
