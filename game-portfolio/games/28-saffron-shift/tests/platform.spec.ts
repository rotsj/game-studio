import { test, expect } from '@playwright/test';
import { start, snap, finish } from './helpers/browser';
import { writeFileSync } from 'node:fs';
test('separate sound and reduced-motion preferences persist', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-nav=settings]').tap();
  for (const k of ['music', 'sfx', 'reducedMotion'])
    await page.locator(`[data-setting=${k}]`).tap();
  await page.reload();
  expect((await snap(page)).save.settings).toEqual({
    music: false,
    sfx: false,
    reducedMotion: true,
  });
});
for (const value of [
  '{broken',
  JSON.stringify({ v: 0 }),
  JSON.stringify({ v: 1, active: { game: { turn: -2 } } }),
])
  test(`save recovery ${value}`, async ({ page }) => {
    await page.addInitScript((v) => localStorage.setItem('saffron-shift-save', v), value);
    await page.goto('/');
    await expect(page.locator('[data-a=new]')).toBeVisible();
  });
test('storage denial keeps the kitchen playable', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('denied');
      },
    }),
  );
  await start(page);
  await expect(page.locator('.stations')).toBeVisible();
});
for (const width of [320, 440])
  test(`portrait layout and interaction latency ${width}`, async ({ page }, info) => {
    const height = width === 320 ? 640 : 956;
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.screenshot({
      path: `evidence/${info.project.name}-${width}-menu.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await page.locator('[data-a=new]').tap();
    await page.screenshot({
      path: `evidence/${info.project.name}-${width}-onboarding.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await start(page);
    const bounds = await page
      .locator('button')
      .evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().toJSON()));
    expect(bounds.every((b) => b.height >= 44 && b.width >= 44 && b.bottom <= height)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({
      path: `evidence/${info.project.name}-${width}-play.png`,
      fullPage: true,
      animations: 'disabled',
    });
    const startTime = Date.now();
    await page.locator('[data-a=pause]').tap();
    const latency = Date.now() - startTime;
    writeFileSync(
      `evidence/${info.project.name}-${width}-latency.json`,
      JSON.stringify({ tapToPauseMs: latency }),
    );
    expect(latency).toBeLessThan(1500);
    await page.locator('[data-a=resume]').tap();
    await finish(page);
    await page.screenshot({
      path: `evidence/${info.project.name}-${width}-victory.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await page.locator('[data-a=claim]').tap();
    await page.locator('[data-nav=home]').tap();
    await page.locator('[data-nav=map]').tap();
    await page.screenshot({
      path: `evidence/${info.project.name}-${width}-progress.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await page.locator('[data-nav=home]').tap();
    await page.locator('[data-nav=settings]').tap();
    await page.screenshot({
      path: `evidence/${info.project.name}-${width}-settings.png`,
      fullPage: true,
      animations: 'disabled',
    });
    expect(errors).toEqual([]);
  });
