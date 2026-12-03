import { test, expect } from '@playwright/test';
test('the complete illustrated racer works without WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind: string, ...args: never[]) {
      return /^webgl/.test(kind) ? null : getContext.call(this, kind, ...args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  await expect(page.locator('#world canvas')).toBeVisible();
  await page.locator('#rudder').tap();
  await expect(page.locator('.race')).not.toHaveClass(/ready/);
});
