import { defineConfig } from '@playwright/test';
const port = Number(process.env.EMBER_PORT || 4335);
const url = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  fullyParallel: false,
  timeout: 45000,
  expect: { timeout: 8000 },
  reporter: [['list'], ['json', { outputFile: 'evidence/browser-results.json' }]],
  use: {
    baseURL: url,
    viewport: { width: 440, height: 956 },
    hasTouch: true,
    deviceScaleFactor: Number(process.env.EMBER_DPR || 2),
  },
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        launchOptions: { args: ['--mute-audio'], executablePath: process.env.CHROMIUM_PATH },
      },
    },
    {
      name: 'webkit',
      use: {
        browserName: 'webkit',
        launchOptions: {
          env: {
            ...process.env,
            WEBKIT_GST_AUDIO_SINK: 'fakesink',
            GST_AUDIO_SINK: 'fakesink',
          } as Record<string, string>,
        },
      },
    },
  ],
  webServer: {
    command: `npm run preview -- --port ${port} --strictPort`,
    url,
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
