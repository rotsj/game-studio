import { test, expect } from '@playwright/test';
import { STAGES } from '../src/rules';
import type { Save } from '../src/session';
import { choose, chains } from './helpers/policy';

type Snap = { view: string; paused: boolean; save: Save; status: string };
const snap = (p: import('@playwright/test').Page) =>
  p.evaluate(() => (window as unknown as { __choir: { state: () => Snap } }).__choir.state());

test('capture mobile overhaul screenshots (440x956, touch)', async ({ page }) => {
  await page.setViewportSize({ width: 440, height: 956 });
  await page.goto('/');
  await expect(page.locator('[data-a=new]')).toBeVisible();
  await page.screenshot({ path: 'screenshots/01-title.png' });

  // Enter Cathedral -> Frame-1 zero-text onboarding with pulsing guide + ghost hand
  await page.locator('[data-a=new]').tap();
  await expect(page.locator('.board')).toBeVisible();
  await expect(page.locator('.ghost-hand')).toBeVisible();
  await page.screenshot({ path: 'screenshots/02-onboarding.png' });

  // Tap a valid chain (triggering onboarding dismissal + live chain preview + commit)
  const a1 = (await snap(page)).save.active!;
  const path1 = choose(STAGES[a1.stage], a1.cells, a1.objectives, a1.turns, a1.loadout);
  expect(path1.length).toBeGreaterThanOrEqual(2);
  for (const idx of path1) await page.locator(`[data-cell="${idx}"]`).tap();
  await expect(page.locator('.ghost-hand')).toHaveCount(0);
  await expect(page.locator('.chain-overlay')).toBeVisible();
  await page.screenshot({ path: 'screenshots/03-gameplay.png' });

  // Commit and play through to win or loss for 04-gameover.png
  await page.locator('[data-a=commit]').tap();
  for (let n = 0; n < 30 && (await snap(page)).status === 'playing'; n++) {
    const cur = (await snap(page)).save.active!;
    const p = chains(cur.cells)[0];
    for (const idx of p) await page.locator(`[data-cell="${idx}"]`).tap();
    await page.locator('[data-a=commit]').tap();
  }
  await expect(page.locator('.sheet')).toBeVisible();
  await page.screenshot({ path: 'screenshots/04-gameover.png' });
});
