import { test, expect } from '@playwright/test';
for (const value of [
  '{broken',
  JSON.stringify({ v: 1 }),
  JSON.stringify({ v: 2, active: { stage: 999 } }),
])
  test(`invalid save recovers ${value}`, async ({ page }) => {
    await page.addInitScript((v) => localStorage.setItem('ember-choir-save', v), value);
    await page.goto('/');
    await expect(page.locator('[data-a=new]')).toBeVisible();
    await page.locator('[data-a=endless]').tap();
    await expect(page.locator('.board')).toBeVisible();
  });
test('denied storage still allows a session', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('denied');
      },
    }),
  );
  await page.goto('/');
  await page.locator('[data-a=endless]').tap();
  await expect(page.locator('.board')).toBeVisible();
});
for (const width of [320, 440])
  test(`portrait layout ${width}`, async ({ page }, info) => {
    const height = width === 320 ? 640 : 956;
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.screenshot({
      path: `evidence/${info.project.name}-${width}-menu.png`,
      fullPage: true,
    });
    await page.locator('[data-a=endless]').tap();
    const bounds = await page
      .locator('button')
      .evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().toJSON()));
    expect(bounds.every((b) => b.width >= 44 && b.height >= 44 && b.bottom <= height)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({
      path: `evidence/${info.project.name}-${width}-play.png`,
      fullPage: true,
    });
  });
