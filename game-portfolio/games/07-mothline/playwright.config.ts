import { defineConfig } from '@playwright/test';
const port = process.env.MOTHLINE_PORT ?? '4316';
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  testIgnore: ['**/determinism.spec.ts'],
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  expect: { timeout: 8000 },
  reporter: [['list'], ['json', { outputFile: 'evidence/browser-results.json' }]],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    actionTimeout: 8000,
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
        launchOptions: {
          args: ['--mute-audio', '--enable-unsafe-swiftshader'],
          executablePath: process.env.CHROMIUM_PATH,
        },
        ...(process.env.CI || process.env.CHROMIUM_PATH ? {} : { channel: 'chrome' }),
      },
    },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: `npm run preview -- --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !!process.env.MOTHLINE_REUSE_SERVER || !process.env.CI,
    timeout: 30000,
  },
});
