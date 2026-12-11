import { defineConfig } from '@playwright/test';
const port = process.env.CLOCKWORK_PORT ?? '4327';
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  expect: { timeout: 8000 },
  reporter: [
    ['list'],
    ['json', { outputFile: 'evidence/browser-results.json' }],
  ],
  // CI deliberately has no artifact upload. Recording a full trace for this
  // 60-room control run costs substantial renderer time without yielding a
  // diagnosable attachment; campaign.spec logs bounded action/wing progress.
  use: {
    baseURL,
    viewport: { width: 440, height: 956 },
    hasTouch: true,
    deviceScaleFactor: 2,
    trace: process.env.CI ? 'off' : 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        launchOptions: {
          args: ['--mute-audio', '--enable-unsafe-swiftshader'],
          executablePath: process.env.CHROMIUM_PATH,
        },
        ...(process.env.CI || process.env.CHROMIUM_PATH
          ? {}
          : { channel: 'chrome' }),
      },
    },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: `npm run preview -- --port ${port} --strictPort --bypass-lock`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
