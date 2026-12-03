import { test, expect } from '@playwright/test';

test('keeps the terrace controls playable when WebGL cannot initialize', async ({ page }) => {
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
  await expect(page.locator('.fallback[data-testid="game-board"]')).toBeVisible();
  await page.locator('.fallback [data-terrace]').nth(1).click();
  await expect(page.locator('.selected-terrace')).toContainText('Terrace 2');
  await expect(page.getByRole('button', { name: /Let the seed walk/ })).toBeEnabled();
});
