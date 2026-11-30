import { test, expect } from '@playwright/test';
import { start, finish, snap, game, turn } from './helpers/browser';
test('all 48 career shifts, final ending and earned equipment through actual touch actions', async ({
  page,
}) => {
  test.setTimeout(900000);
  await start(page);
  for (let n = 1; n <= 48; n++) {
    expect((await game(page)).shift).toBe(n);
    await finish(page);
    await page.locator('[data-a=claim]').tap();
  }
  const s = await snap(page);
  expect(s.view).toBe('ending');
  expect(s.save.cleared).toHaveLength(48);
  expect(s.save.owned).toEqual(['warming', 'bell', 'sharp', 'backup']);
  expect(s.save.recipes.every((n) => n > 0)).toBe(true);
  await page.locator('[data-nav=home]').tap();
  await page.locator('[data-nav=gear]').tap();
  for (const k of ['warming', 'bell', 'sharp']) await page.locator(`[data-gear=${k}]`).tap();
  expect((await snap(page)).save.equipped).toEqual(['warming', 'bell']);
  await page.locator('[data-nav=home]').tap();
  await page.locator('[data-nav=map]').tap();
  await page.locator('[data-shift="47"]').tap();
  await finish(page);
  await page.locator('[data-a=claim]').tap();
  expect((await snap(page)).save.cleared).toHaveLength(48);
});
test('daily serves three kitchens, survives midnight and does not unlock career', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.clock.setFixedTime(new Date('2026-11-30T12:00:00Z'));
  await page.goto('/');
  await page.locator('[data-a=daily]').tap();
  await turn(page);
  const before = (await snap(page)).save.active;
  await page.reload();
  await page.locator('[data-a=continue]').tap();
  expect((await snap(page)).save.active).toEqual(before);
  await page.clock.setFixedTime(new Date('2026-12-01T12:00:00Z'));
  for (let i = 0; i < 3; i++) {
    await finish(page);
    await page.locator('[data-a=claim]').tap();
  }
  const s = await snap(page);
  expect(s.view).toBe('daily-result');
  expect(s.save.cleared).toEqual([]);
  expect(s.save.daily['2026-11-30']).toBeGreaterThan(0);
});
test('waiting loses; retry, pause, background and exact cooking save work', async ({ page }) => {
  await start(page);
  await turn(page);
  const before = await game(page);
  await page.locator('[data-a=pause]').tap();
  await page.reload();
  await page.locator('[data-a=continue]').tap();
  expect(await game(page)).toEqual(before);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect((await snap(page)).paused).toBe(true);
  await page.locator('[data-a=resume]').tap();
  for (let i = 0; i < 60 && (await game(page)).status === 'playing'; i++)
    await page.locator('[data-a=wait]').tap();
  expect((await game(page)).status).toBe('lost');
  await page.locator('[data-a=retry]').tap();
  expect((await game(page)).turn).toBe(0);
});
test('endless generates a different next service and failure resets the streak', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.clock.setFixedTime(new Date('2026-11-30T12:00:00Z'));
  await page.goto('/');
  await page.locator('[data-a=endless]').tap();
  const seed = (await game(page)).seed;
  await finish(page);
  await page.locator('[data-a=claim]').tap();
  expect((await snap(page)).save.active!.chain).toBe(1);
  expect((await game(page)).seed).not.toBe(seed);
  for (let i = 0; i < 60 && (await game(page)).status === 'playing'; i++)
    await page.locator('[data-a=wait]').tap();
  await page.locator('[data-a=retry]').tap();
  expect((await snap(page)).save.active!.chain).toBe(0);
});
