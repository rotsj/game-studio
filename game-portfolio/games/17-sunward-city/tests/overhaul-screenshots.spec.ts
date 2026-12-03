import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { SCENARIOS, type City } from '../src/city';

const read = (p: Page) =>
  p.evaluate(() => (window as unknown as { __sunward: { state: () => City } }).__sunward.state());

async function tapParcel(p: Page, index: number) {
  const q = await p.evaluate(
    (i) =>
      (
        window as unknown as { __sunward: { project: (i: number) => { x: number; y: number } } }
      ).__sunward.project(i),
    index,
  );
  await p.touchscreen.tap(q.x, q.y);
}

test('mobile 440x956 overhaul flow and screenshots 01-04', async ({ page }) => {
  mkdirSync('screenshots', { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  await page.screenshot({ path: 'screenshots/01-title.png' });

  // Zero-text frame-1 onboarding: goes straight to game board with ghost hand
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.locator('.ghost-hand')).toBeVisible();
  await page.screenshot({ path: 'screenshots/02-onboarding.png' });

  // Tap entrance parcel to place first road -> ghost hand disappears
  const entrance = SCENARIOS[0].entrance;
  await tapParcel(page, entrance);
  await expect(page.locator('.ghost-hand')).toHaveCount(0);
  expect((await read(page)).cells[entrance].kind).toBe('road');

  // Extend road right and place Cottage + Park adjacent to trigger Synergy Combo
  await tapParcel(page, entrance + 1);
  await tapParcel(page, entrance + 2);
  await page.locator('[data-kind="home"]').tap();
  await tapParcel(page, entrance + 1 - 6);
  await page.locator('[data-kind="park"]').tap();
  await tapParcel(page, entrance + 2 - 6);

  const midState = await read(page);
  expect(midState.combo).toBeGreaterThanOrEqual(1);
  await expect(page.locator('.combo-pill')).toBeVisible();
  await page.screenshot({ path: 'screenshots/03-gameplay.png' });
  await page.getByTestId('advance').tap();

  // Trigger near-miss game over by disconnecting entrance road & advancing
  await page.locator('[data-action="erase"]').tap();
  await tapParcel(page, entrance);
  for (let m = 0; m < 10 && (await read(page)).status === 'active'; m++) {
    await page.getByTestId('advance').tap();
  }
  expect((await read(page)).status).toBe('lost');
  await expect(page.locator('.near-miss')).toBeVisible();
  await page.screenshot({ path: 'screenshots/04-gameover.png' });

  // Instant retry works cleanly
  await page.getByTestId('restart').tap();
  expect((await read(page)).month).toBe(0);
  expect((await read(page)).status).toBe('active');
  expect(errors).toEqual([]);
});
