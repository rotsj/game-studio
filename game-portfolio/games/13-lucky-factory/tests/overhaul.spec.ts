import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';

test.use({ viewport: { width: 440, height: 956 }, hasTouch: true });

test('captures 01-title through 04-gameover mobile screenshots and verifies layout', async ({
  page,
}) => {
  test.setTimeout(60000);
  mkdirSync('screenshots', { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  await page.screenshot({ path: 'screenshots/01-title.png' });

  // Frame-1 zero-text onboarding
  await page.getByTestId('seed').fill('44');
  await page.getByTestId('new-game').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.locator('.ghost-hand')).toBeVisible();
  await page.screenshot({ path: 'screenshots/02-onboarding.png' });

  // Draft recommended part, then spin to trigger combo & tile payout badges
  const rec = page.locator('.choices button.recommended');
  if (await rec.count()) await rec.click();
  else await page.locator('[data-draft]').first().click();

  await expect(page.getByTestId('spin')).toBeVisible();
  await page.getByTestId('spin').tap();
  await expect(page.locator('.tile-payout').first()).toBeVisible();

  // Draft one more part and spin again for a fuller board
  const nextDraft = page.locator('[data-draft]').first();
  if (await nextDraft.count()) await nextDraft.tap();
  await page.getByTestId('spin').tap();
  await expect(page.locator('.tile-payout').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  await page.screenshot({ path: 'screenshots/03-gameplay.png' });

  // Trigger genuine insolvency by skipping all drafts/machines
  for (let i = 0; i < 80; i++) {
    if (await page.getByTestId('result').count()) break;
    if (await page.locator('[data-skip="part"]').count())
      await page.locator('[data-skip="part"]').tap();
    if (await page.locator('[data-skip="machine"]').count())
      await page.locator('[data-skip="machine"]').tap();
    if (await page.getByTestId('spin').count()) await page.getByTestId('spin').tap();
  }
  await expect(page.getByTestId('result')).toBeVisible();
  await expect(page.getByTestId('restart')).toBeVisible();
  await page.screenshot({ path: 'screenshots/04-gameover.png' });

  expect(errors).toEqual([]);
});
