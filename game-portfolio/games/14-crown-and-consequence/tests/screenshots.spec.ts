import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { policy, type Reign } from '../src/rules';

const KEY = 'crown-and-consequence-save';

test('captures mobile 440x956 overhaul screenshots', async ({ page }) => {
  mkdirSync('screenshots', { recursive: true });
  await page.setViewportSize({ width: 440, height: 956 });
  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  await page.screenshot({ path: 'screenshots/01-title.png' });

  // 02-onboarding: zero-text frame-1 onboarding with ghost-hand & pulsing targets
  await page.getByTestId('new-game').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.locator('.ghost-hand')).toBeVisible();
  await page.screenshot({ path: 'screenshots/02-onboarding.png' });

  // 03-gameplay: play balanced moves to build equilibrium streak and show live preview
  for (let i = 0; i < 4; i++) {
    const r = await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)!).run as Reign,
      KEY,
    );
    await page.locator(`[data-choice=${policy(r)}]`).click();
  }
  await expect(page.locator('.ghost-hand')).toHaveCount(0);
  await page.locator('[data-choice=left]').dispatchEvent('pointerenter');
  await page.screenshot({ path: 'screenshots/03-gameplay.png' });

  // 04-gameover: push one pillar to collapse for near-miss & instant retry screen
  for (let i = 0; i < 60; i++) {
    const r = await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)!).run as Reign,
      KEY,
    );
    if (r.status !== 'court') break;
    await page.locator('[data-choice=right]').click();
  }
  await expect(page.getByTestId('result')).toBeVisible();
  await page.screenshot({ path: 'screenshots/04-gameover.png' });
});
