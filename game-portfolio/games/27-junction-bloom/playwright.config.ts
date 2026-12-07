import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  testIgnore: ['**/determinism.spec.ts'],
  workers: 1,
  fullyParallel: false,
  timeout: 45000,
  expect: { timeout: 8000 },
  reporter: [['list'], ['json', { outputFile: 'evidence/browser-results.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:4336',
    viewport: { width: 440, height: 956 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run preview -- --port 4336 --strictPort',
    url: 'http://127.0.0.1:4336',
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
