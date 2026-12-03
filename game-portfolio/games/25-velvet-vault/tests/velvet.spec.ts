import { test, expect, type Page } from '@playwright/test';
import { assess, type Game } from '../src/rules';
import type { Career } from '../src/session';
import { chooseAction } from './helpers/policy';

type Snap = {
  game: Game;
  career: Career;
  screen: string;
  paused: boolean;
  selected: number | null;
  firstTouch: boolean;
  retryMs?: number;
  settings: { music: boolean; sfx: boolean; reducedMotion: boolean };
};
const snap = (page: Page) =>
  page.evaluate(() => (window as unknown as { __velvetVault: () => Snap }).__velvetVault());

async function start(page: Page, seed = 1) {
  await page.clock.setFixedTime(new Date(seed));
  await page.goto('/');
  await page.locator('[data-action=start]').tap();
  await expect(page.locator('.board')).toBeVisible();
}

async function cash(page: Page, index: number) {
  await page.locator(`[data-contract="${index}"]`).tap();
  await page.locator('[data-action=cash]').tap();
}

async function playLegal(page: Page, until = 12) {
  for (let i = 0; i < 220; i++) {
    const state = await snap(page);
    if (state.game.status !== 'playing' || state.game.stage >= until) return;
    const action = chooseAction(state.game);
    if (action.type === 'toggle') await page.locator(`[data-lock="${action.index}"]`).tap();
    else if (action.type === 'reroll') await page.locator('[data-action=reroll]').tap();
    else if (action.type === 'attempt') await cash(page, action.index);
  }
  throw Error('legal campaign did not settle');
}

test('frame one teaches the valid five-die lock with touch feedback', async ({ page }) => {
  await start(page);
  expect((await snap(page)).game.dice).toEqual([2, 2, 3, 4, 5]);
  await expect(page.locator('.heat-pips i')).toHaveCount(10);
  await expect(page.locator('.die')).toHaveCount(5);
  await expect(page.locator('.ghost-hand')).toBeVisible();
  const die = page.locator('[data-lock="0"]');
  const box = await die.boundingBox();
  if (!box) throw Error('first die missing');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(die).toHaveClass(/pressed/);
  await expect(die.locator('.lock-preview')).toBeVisible();
  await page.mouse.up();
  expect((await snap(page)).firstTouch).toBe(true);
  await expect(page.locator('.ghost-hand')).toHaveCount(0);
});

test('pressing previews a lock or cash-in, while a cancelled press commits neither', async ({
  page,
}) => {
  await start(page);
  const beforeLock = (await snap(page)).game;
  const die = page.locator('[data-lock="0"]');
  await die.dispatchEvent('pointerdown');
  await expect(die).toHaveClass(/pressed/);
  await expect(die.locator('.lock-preview')).toBeVisible();
  await die.dispatchEvent('pointercancel');
  await expect(die).not.toHaveClass(/pressed/);
  expect((await snap(page)).game).toEqual(beforeLock);

  const beforeCash = (await snap(page)).game;
  const cashIn = page.locator('[data-action=cash]');
  await cashIn.dispatchEvent('pointerdown');
  await expect(page.locator('.contract-card.previewing .contract-preview')).toBeVisible();
  await cashIn.dispatchEvent('pointercancel');
  await expect(page.locator('.contract-card.previewing')).toHaveCount(0);
  expect((await snap(page)).game).toEqual(beforeCash);
});

test('a legal case builds combo, crosses the three wings, and records a clean exit', async ({
  page,
}) => {
  await start(page, 1);
  await playLegal(page);
  const state = await snap(page);
  expect(state.game.status).toBe('won');
  expect(state.game.stage).toBe(12);
  expect(state.game.bestCombo).toBeGreaterThanOrEqual(2);
  expect(state.game.score).toBeGreaterThan(12);
  expect(state.career.contracts).toBe(12);
  expect(state.career.secured.length).toBeGreaterThan(3);
});

test('bad cash-ins raise heat and retry replaces a failed case in under 300ms', async ({
  page,
}) => {
  await start(page, 11);
  for (let i = 0; i < 60 && (await snap(page)).game.status === 'playing'; i++) {
    const state = await snap(page);
    const worst =
      state.game.hand.find((index) => !assess(state.game, index).valid) ??
      [...state.game.hand].sort(
        (a, b) => assess(state.game, b).heat - assess(state.game, a).heat,
      )[0];
    await cash(page, worst);
  }
  expect((await snap(page)).game.status).toBe('lost');
  await page.locator('[data-action=again]').tap();
  await expect.poll(async () => (await snap(page)).retryMs).toBeGreaterThan(0);
  const after = await snap(page);
  expect(after.game).toMatchObject({ heat: 0, stage: 0, status: 'playing' });
  expect(after.retryMs).toBeLessThan(300);
  console.log(`instant retry: ${after.retryMs.toFixed(1)}ms`);
});

test('daily remains deterministic, endless continues, and persistence respects a five-die case', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-03T12:00:00Z'));
  await page.goto('/');
  await page.locator('[data-action=daily]').tap();
  const daily = (await snap(page)).game;
  await page.locator('[data-nav=menu]').tap();
  await page.locator('[data-action=daily]').tap();
  expect((await snap(page)).game).toEqual(daily);
  await page.locator('[data-lock="0"]').tap();
  await page.locator('[data-action=reroll]').tap();
  const saved = (await snap(page)).game;
  await page.reload();
  await page.locator('[data-action=continue]').tap();
  expect((await snap(page)).game).toEqual(saved);
  await page.locator('[data-nav=menu]').tap();
  await page.locator('[data-action=endless]').tap();
  await playLegal(page, 13);
  expect((await snap(page)).game.stage).toBeGreaterThan(12);
});

test('session settings persist and backgrounding pauses an active case', async ({ page }) => {
  await start(page, 7);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect((await snap(page)).paused).toBe(true);
  await page.locator('[data-action=resume]').tap();
  await page.locator('[data-action=pause]').tap();
  await page.locator('[data-nav=settings]').tap();
  for (const setting of ['music', 'sfx', 'reducedMotion'])
    await page.locator(`[data-setting="${setting}"]`).tap();
  await page.reload();
  expect((await snap(page)).settings).toEqual({ music: false, sfx: false, reducedMotion: true });
});

for (const width of [320, 440])
  test(`portrait touch targets and no overflow at ${width}px`, async ({ page }) => {
    const height = width === 320 ? 640 : 956;
    await page.setViewportSize({ width, height });
    await start(page);
    const bounds = await page
      .locator('button:visible')
      .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()));
    expect(bounds.every((box) => box.height >= 44 && box.width >= 44 && box.bottom <= height)).toBe(
      true,
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  });

test('palette tokens and font pairing match the Noir Casino manifest', async ({ page }) => {
  await page.goto('/');
  const tokens = await page.evaluate(() => {
    const css = getComputedStyle(document.documentElement);
    return ['--bg', '--surface', '--ink', '--accent', '--alert'].map((name) =>
      css.getPropertyValue(name).trim(),
    );
  });
  expect(tokens).toEqual(['#0d241c', '#16382c', '#f6eedc', '#e6b84c', '#e63946']);
  await start(page);
  await expect(page.locator('.felt-tray')).toHaveCSS('border-radius', '12px');
  await expect(page.locator('.contract-card h2').first()).toHaveCSS('font-family', /Georgia|Didot/);
});

test('captures title, onboarding, combo play, and game-over at the canonical mobile viewport', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'Canonical captures are created once in Chromium.');
  await page.setViewportSize({ width: 440, height: 956 });
  await page.clock.setFixedTime(new Date(1));
  await page.goto('/');
  await page.screenshot({ path: 'screenshots/01-title.png', animations: 'disabled' });
  await page.locator('[data-action=start]').tap();
  await page.screenshot({ path: 'screenshots/02-onboarding.png', animations: 'disabled' });
  await playLegal(page, 4);
  await page.screenshot({ path: 'screenshots/03-gameplay.png', animations: 'disabled' });
  for (let i = 0; i < 60 && (await snap(page)).game.status === 'playing'; i++) {
    const state = await snap(page);
    const bad =
      state.game.hand.find((index) => !assess(state.game, index).valid) ?? state.game.hand[0];
    await cash(page, bad);
  }
  expect((await snap(page)).game.status).toBe('lost');
  await page.screenshot({ path: 'screenshots/04-gameover.png', animations: 'disabled' });
});

for (const value of [
  '{broken',
  JSON.stringify({ seed: 0 }),
  JSON.stringify({ v: 2, history: [null] }),
])
  test(`corrupt save recovery ${value}`, async ({ page }) => {
    await page.addInitScript((stored) => {
      localStorage.setItem('velvet-vault-save-v2', stored);
      localStorage.setItem('velvet-vault-career-v2', stored);
    }, value);
    await page.goto('/');
    await expect(page.locator('[data-action=start]')).toBeVisible();
    await page.locator('[data-nav=stats]').tap();
    await expect(page.locator('h1')).toContainText('The ledger');
  });

test('blocked storage still leaves a playable case', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw Error('denied');
      },
    }),
  );
  await page.goto('/');
  await page.locator('[data-action=endless]').tap();
  await expect(page.locator('.board')).toBeVisible();
});
