import { test, expect } from '@playwright/test';
test('onboarding, held-shot controls, pause and retry are touch-operable', async ({ page }) => {
  const time = new Date('2026-11-30T12:00:00Z');
  await page.clock.install({ time });
  await page.clock.pauseAt(time);
  await page.goto('/');
  await page.locator('[data-a=new]').tap();
  await page.locator('[data-a=practice]').tap();
  const c = page.getByTestId('course'),
    box = (await c.boundingBox())!;
  await page.mouse.move(box.x + (52 / 320) * box.width, box.y + (374 / 430) * box.height);
  await page.mouse.down();
  await page.mouse.move(box.x + (52 / 320) * box.width, box.y + (430 / 430) * box.height);
  await page.mouse.up();
  await expect(page.locator('.hud')).toContainText('STROKES 1');
  await page.getByRole('button', { name: 'Pause', exact: true }).tap();
  await expect(page.getByRole('dialog')).toContainText('ROUND PAUSED');
  await page.getByRole('button', { name: 'RESUME', exact: true }).tap();
  await page.clock.runFor(100);
  await page.locator('[data-a=retry]').tap();
  await expect(page.locator('.hud')).toContainText('STROKES 0');
});
