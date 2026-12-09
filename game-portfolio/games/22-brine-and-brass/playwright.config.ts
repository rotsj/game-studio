import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  testIgnore: '**/determinism.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  expect: { timeout: 8000 },
  reporter: [['list'], ['json', { outputFile: 'evidence/browser-results.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:4331',
    viewport: { width: 440, height: 956 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    trace: process.env.CI ? 'off' : 'retain-on-failure',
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
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run preview -- --port 4331 --strictPort',
    url: 'http://127.0.0.1:4331',
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
