import { test, expect } from '@playwright/test';

test('keeps parcel selection playable when WebGL cannot initialize', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind: string, ...args: never[]) {
      return /^webgl/.test(kind) ? null : getContext.call(this, kind, ...args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto('/');
  await page.getByTestId('new-game').click();
  const tutorial = page.getByTestId('tutorial-start');
  if (await tutorial.count()) {
    if (await tutorial.isDisabled()) {
      for (const button of await page.locator('[data-action="lesson"],[data-try]').all()) await button.click();
    }
    await tutorial.click();
  }
  const board = page.getByTestId('city-canvas');
  await expect(board).toHaveAttribute('data-renderer', 'canvas2d');
  await board.click({ position: { x: 220, y: 420 } });
  await expect(page.getByTestId('game-board')).toBeVisible();
});
