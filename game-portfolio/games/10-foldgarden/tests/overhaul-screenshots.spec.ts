import { test, expect } from '@playwright/test';
import { createGarden } from '../src/game';
import { solveVisible } from './solver';

test('captures mobile overhaul screenshots (01-title through 04-gameover)', async ({ page }) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  await page.screenshot({ path: 'screenshots/01-title.png' });

  // Frame-1 zero-text onboarding with diegetic ghost-hand
  await page.getByTestId('new-game').tap();
  await expect(page.locator('canvas[data-ready=true]')).toBeVisible();
  await expect(page.getByTestId('ghost-hand')).toBeVisible();
  await page.screenshot({ path: 'screenshots/02-onboarding.png' });

  // Solve enough moves to trigger a FLOW combo and capture active gameplay
  const g = createGarden(0);
  const answer = solveVisible(g);
  expect(answer.moves).not.toBeNull();
  for (const move of answer.moves!.slice(0, Math.max(1, answer.moves!.length - 1))) {
    await page.locator(`[data-terrace="${move.tile}"]`).first().tap();
    await page.locator(`[data-action="${move.kind}"]`).tap();
  }
  await expect(page.getByTestId('ghost-hand')).toHaveCount(0);
  await expect(page.locator('canvas[data-ready=true]')).toBeVisible();
  await page.screenshot({ path: 'screenshots/03-gameplay.png' });

  // Trigger game over (3 failed seed releases on unsolved board)
  for (let i = 0; i < 3; i++) {
    const release = page.locator('[data-action="release"]');
    if (await release.isEnabled()) {
      await release.tap();
    }
  }
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({ path: 'screenshots/04-gameover.png' });
  expect(errors).toEqual([]);
});
