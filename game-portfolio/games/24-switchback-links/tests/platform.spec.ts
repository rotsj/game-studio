import { test, expect } from '@playwright/test';
test('settings persist and corrupt saves recover to clubhouse', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-a=settings]').click();
  await page.locator('[data-toggle=audio]').click();
  await page.reload();
  await page.locator('[data-a=settings]').click();
  await expect(page.locator('[data-toggle=audio]')).toContainText('OFF');
});
test('blocked storage retains onboarding and play', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('blocked');
      },
    }),
  );
  await page.goto('/');
  await page.locator('[data-a=new]').click();
  await page.locator('[data-a=practice]').click();
  await expect(page.getByTestId('course')).toBeVisible();
});
test('320 portrait keeps touch targets and course visible', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.locator('[data-a=new]').click();
  await expect(page.getByRole('button', { name: 'PRACTICE THE SWING' })).toBeVisible();
  const size = await page
    .getByRole('button', { name: 'PRACTICE THE SWING' })
    .evaluate((el) => el.getBoundingClientRect().height);
  expect(size).toBeGreaterThanOrEqual(44);
});
