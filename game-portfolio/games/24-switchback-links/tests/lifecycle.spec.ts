import { test, expect, type Page } from '@playwright/test';
import type { Ball } from '../src/rules';
type Snap = {
  ball?: Ball;
  clock: number;
  paused: boolean;
  save: { audio: boolean; music: boolean; reduced: boolean };
};
const snap = (p: Page) =>
  p.evaluate(() =>
    (window as unknown as { __switchbackSnapshot: () => Snap }).__switchbackSnapshot(),
  );
async function freeze(p: Page) {
  const time = new Date('2026-11-30T12:00:00Z');
  await p.clock.install({ time });
  await p.clock.pauseAt(time);
}
async function enter(p: Page) {
  await p.goto('/');
  await p.locator('[data-a=new]').tap();
  await p.locator('[data-a=practice]').tap();
}
async function swing(p: Page) {
  const b = (await p.getByTestId('course').boundingBox())!;
  await p.mouse.move(b.x + (52 / 320) * b.width, b.y + (374 / 430) * b.height);
  await p.mouse.down();
  await p.mouse.move(b.x + (52 / 320) * b.width, b.y + (452 / 430) * b.height);
  await p.mouse.up();
  expect((await snap(p)).ball!.strokes).toBe(1);
}
for (const payload of [
  '{broken',
  JSON.stringify({ v: 1 }),
  JSON.stringify({ v: 2, active: { hole: 999 } }),
])
  test(`invalid save recovers: ${payload}`, async ({ page }) => {
    await page.addInitScript(
      (value) => localStorage.setItem('switchback-links-save', value),
      payload,
    );
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'START COURSE' })).toBeVisible();
    await page.locator('[data-a=new]').tap();
    await page.locator('[data-a=practice]').tap();
    await expect(page.getByTestId('course')).toBeVisible();
  });
test('paused moving ball and clock restore exactly and resume normal physics', async ({ page }) => {
  await freeze(page);
  await enter(page);
  await swing(page);
  await page.clock.runFor(150);
  await page.getByRole('button', { name: 'Pause', exact: true }).tap();
  const before = await snap(page);
  await page.clock.runFor(4000);
  expect(await snap(page)).toMatchObject({ clock: before.clock, ball: before.ball, paused: true });
  await page.reload();
  await page.locator('[data-a=continue]').tap();
  const restored = await snap(page);
  expect(restored.ball).toEqual(before.ball);
  expect(restored.clock).toBe(before.clock);
  await page.clock.runFor(200);
  expect((await snap(page)).clock).toBeGreaterThan(before.clock);
});
test('backgrounding freezes simulation and diagnostics are read-only copies', async ({ page }) => {
  await freeze(page);
  await enter(page);
  await swing(page);
  await page.clock.runFor(150);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const before = await snap(page);
  expect(before.paused).toBe(true);
  await page.clock.runFor(5000);
  expect(await snap(page)).toEqual(before);
  await page.evaluate(() => {
    const s = (window as unknown as { __switchbackSnapshot: () => Snap }).__switchbackSnapshot();
    s.clock = 999;
    s.ball!.x = 999;
  });
  expect(await snap(page)).toEqual(before);
});
test('separate effects, music and reduced motion persist', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-a=settings]').tap();
  for (const key of ['audio', 'music', 'reduced']) await page.locator(`[data-toggle=${key}]`).tap();
  await page.reload();
  await page.locator('[data-a=settings]').tap();
  for (const key of ['audio', 'music'])
    await expect(page.locator(`[data-toggle=${key}]`)).toContainText('OFF');
  await expect(page.locator('[data-toggle=reduced]')).toContainText('ON');
});
