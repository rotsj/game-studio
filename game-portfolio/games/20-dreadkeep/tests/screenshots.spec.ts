import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';

test.use({ viewport: { width: 440, height: 956 }, hasTouch: true, deviceScaleFactor: 2 });

test('capture overhaul verification screenshots (01-title through 04-gameover)', async ({
  page,
}) => {
  test.setTimeout(60000);
  mkdirSync('screenshots', { recursive: true });

  // 01: Title screen
  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'screenshots/01-title.png' });

  // 02: Frame-1 zero-text onboarding (pulsing target + ghost hand)
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.locator('[data-ghost-hand]')).toBeVisible();
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'screenshots/02-onboarding.png' });

  // 03: Gameplay with traps, synergy, and combo
  // Tap recommended cell to place Scythe (ghost hand vanishes), then stack Teeth & Duelist
  await page.locator('[data-floor="0"][data-x="2"]').tap();
  await expect(page.locator('[data-ghost-hand]')).toHaveCount(0);

  await page.locator('[data-tool="teeth"]').tap();
  await page.locator('[data-floor="0"][data-x="2"]').tap();

  await page.locator('[data-tool="duelist"]').tap();
  await page.locator('[data-floor="0"][data-x="3"]').tap();

  // Start wave and speed up to 3x
  await page.getByTestId('release').tap();
  await page.locator('[data-action="speed"]').tap();
  await page.locator('[data-action="speed"]').tap();

  // Wait until at least 1 kill or active wave action
  await expect
    .poll(async () => {
      const kills = await page.locator('[data-live-kills]').textContent();
      return Number(kills ?? 0);
    })
    .toBeGreaterThanOrEqual(1);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'screenshots/03-gameplay.png' });

  // 04: Game over (loss with near-miss & instant retry)
  await page.getByTestId('pause').tap();
  await page.getByTestId('restart').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  // Start wave with 0 defenses so heroes breach & escape (keep speed at 3x)
  await page.getByTestId('release').tap();
  while ((await page.locator('[data-action="speed"]').textContent()) !== '3×') {
    await page.locator('[data-action="speed"]').tap();
  }
  await expect(page.getByTestId('result')).toBeVisible({ timeout: 45000 });
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'lost');
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'screenshots/04-gameover.png' });
});
