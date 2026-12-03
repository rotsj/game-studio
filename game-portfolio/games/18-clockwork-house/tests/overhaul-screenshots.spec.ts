import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { campaignRoutes as routes } from './routes';

test.use({
  viewport: { width: 440, height: 956 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
});

test('captures 01-title through 04-gameover on 440x956 mobile touch', async ({ page }) => {
  mkdirSync('screenshots', { recursive: true });

  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'screenshots/01-title.png' });

  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.locator('.ghost-hand')).toBeVisible();
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'screenshots/02-onboarding.png' });

  // Play partway through Room 1 to show active gameplay, combo, and vanished onboarding
  const sol = routes[0].solution;
  const mid = Math.max(2, Math.floor(sol.length / 2));
  for (let i = 0; i < mid; i++) {
    await page.locator(`[data-input="${sol[i]}"]`).tap();
  }
  await expect(page.locator('.ghost-hand')).toHaveCount(0);
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'screenshots/03-gameplay.png' });

  // Finish Room 1 to show the Escapement Sealed result screen
  for (let i = mid; i < sol.length; i++) {
    await page.locator(`[data-input="${sol[i]}"]`).tap();
  }
  await expect(page.getByTestId('result')).toBeVisible();
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'screenshots/04-gameover.png' });
});
