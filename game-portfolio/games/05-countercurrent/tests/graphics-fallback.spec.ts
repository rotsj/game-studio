import { test, expect } from '@playwright/test';

test('keeps the race playable when WebGL cannot initialize', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind: string, ...args: never[]) {
      return /^webgl/.test(kind) ? null : getContext.call(this, kind, ...args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.locator('[data-action="lesson"]').click();
  await page.getByTestId('tutorial-start').click();
  await expect(page.locator('#world canvas[aria-label="Course map"]')).toBeVisible();
  await page.getByLabel('Steer starboard').dispatchEvent('pointerdown', { pointerId: 1 });
  await page.getByLabel('Steer starboard').dispatchEvent('pointerup', { pointerId: 1 });
  await expect(page.getByTestId('game-board')).toBeVisible();
});
