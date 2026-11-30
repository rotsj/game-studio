import { test, expect, type Page } from '@playwright/test';
import type { Game } from '../src/rules';
import type { Career } from '../src/session';
import { chooseAction } from './helpers/policy';
type Snap = {
  game: Game;
  career: Career;
  screen: string;
  paused: boolean;
  settings: { music: boolean; sfx: boolean; reducedMotion: boolean };
};
const snap = (p: Page) =>
  p.evaluate(() => (window as unknown as { __velvetVault: () => Snap }).__velvetVault());
async function start(p: Page, seed = 1) {
  await p.clock.setFixedTime(new Date(seed));
  await p.goto('/');
  await p.locator('[data-action=learn]').tap();
  await p.locator('[data-lesson=lock]').tap();
  await p.locator('[data-lesson=roll]').tap();
  await p.locator('[data-action=start]').tap();
}
async function step(p: Page, naive = false) {
  const g = (await snap(p)).game,
    a = naive ? { type: 'attempt' as const, index: g.hand[0] } : chooseAction(g);
  if (a.type === 'toggle') await p.locator(`[data-lock="${a.index}"]`).tap();
  if (a.type === 'reroll') await p.locator('[data-action=reroll]').tap();
  if (a.type === 'attempt') await p.locator(`[data-contract="${a.index}"]`).tap();
}
async function finish(p: Page, naive = false) {
  for (let i = 0; i < 150 && (await snap(p)).game.status === 'playing'; i++) await step(p, naive);
  expect((await snap(p)).game.status).not.toBe('playing');
}
test('complete legal twelve-mark case, earned collection and retry', async ({ page }) => {
  await start(page, 1);
  await finish(page);
  const s = await snap(page);
  expect(s.game.status).toBe('won');
  expect(s.game.stage).toBe(12);
  expect(s.career.contracts).toBe(12);
  expect(s.career.secured.length).toBeGreaterThan(3);
  await page.locator('[data-action=again]').tap();
  expect((await snap(page)).game.stage).toBe(0);
});
test('locks and board resume exactly; settings persist; background pauses', async ({ page }) => {
  await start(page, 7);
  await page.locator('[data-lock="0"]').tap();
  await page.locator('[data-action=reroll]').tap();
  const before = (await snap(page)).game;
  await page.reload();
  await page.locator('[data-action=continue]').tap();
  expect((await snap(page)).game).toEqual(before);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect((await snap(page)).paused).toBe(true);
  await page.locator('[data-action=resume]').tap();
  await page.locator('[data-nav=settings]').tap();
  for (const k of ['music', 'sfx', 'reducedMotion'])
    await page.locator(`[data-setting=${k}]`).tap();
  await page.reload();
  expect((await snap(page)).settings).toEqual({ music: false, sfx: false, reducedMotion: true });
});
test('bad decisions can lose and a fresh retry resets heat', async ({ page }) => {
  await start(page, 11);
  await finish(page, true);
  expect((await snap(page)).game.status).toBe('lost');
  await page.locator('[data-action=again]').tap();
  expect((await snap(page)).game).toMatchObject({ heat: 0, stage: 0, status: 'playing' });
});
test('daily is reproducible and endless keeps advancing beyond twelve marks', async ({ page }) => {
  test.setTimeout(60000);
  await page.clock.setFixedTime(new Date('2026-11-30T12:00:00Z'));
  await page.goto('/');
  await page.locator('[data-action=daily]').tap();
  const initial = (await snap(page)).game;
  await step(page);
  await page.locator('[data-nav=menu]').tap();
  await page.locator('[data-action=daily]').tap();
  expect((await snap(page)).game).toEqual(initial);
  await page.locator('[data-nav=menu]').tap();
  await page.clock.setFixedTime(new Date(1));
  await page.locator('[data-action=endless]').tap();
  for (
    let i = 0;
    i < 200 && (await snap(page)).game.stage < 18 && (await snap(page)).game.status === 'playing';
    i++
  )
    await step(page);
  expect((await snap(page)).game.stage).toBeGreaterThan(12);
});
for (const width of [320, 440])
  test(`portrait layout ${width}`, async ({ page }, info) => {
    const height = width === 320 ? 640 : 956;
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.screenshot({
      path: `evidence/${info.project.name}-${width}-menu.png`,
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
  });
for (const value of [
  '{broken',
  JSON.stringify({ seed: 0 }),
  JSON.stringify({ v: 2, history: [null] }),
])
  test(`corrupt save recovery ${value}`, async ({ page }) => {
    await page.addInitScript((v) => {
      localStorage.setItem('velvet-vault-save-v2', v);
      localStorage.setItem('velvet-vault-career-v2', v);
    }, value);
    await page.goto('/');
    await expect(page.locator('[data-action=learn]')).toBeVisible();
    await page.locator('[data-nav=stats]').tap();
    await expect(page.locator('h1')).toContainText('THE LEDGER');
  });
test('blocked storage allows play', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('denied');
      },
    }),
  );
  await page.goto('/');
  await page.locator('[data-action=endless]').tap();
  await expect(page.locator('.board')).toBeVisible();
});
