import { expect, test, type Page } from '@playwright/test';

type StoredGarden = {
  status: 'build' | 'wave' | 'win' | 'loss';
  wave: number;
  garden: number;
  bestChain?: number;
  lamps: { slot: number }[];
};

test.use({ viewport: { width: 440, height: 956 }, hasTouch: true, deviceScaleFactor: 1 });

const image = (path: string) => ({ path, scale: 'css' as const });
const garden = (page: Page) =>
  page.evaluate<StoredGarden>(() => JSON.parse(localStorage.getItem('mothline-save')!).garden);

async function advanceUntil(page: Page, predicate: (g: StoredGarden) => boolean, limit = 70) {
  for (let i = 0; i < limit; i++) {
    const state = await garden(page);
    if (predicate(state)) return state;
    await page.clock.runFor(1000);
  }
  throw new Error('The garden did not reach the requested state through the visible UI.');
}

async function plant(page: Page, slot: number, lamp: 'amber' | 'moon' | 'prism') {
  await page.locator(`[data-slot="${slot}"]`).tap();
  await page.locator(`[data-lamp="${lamp}"]`).tap();
}

test('mobile overhaul: visible onboarding, real combo flight, progression, loss and retry', async ({
  page,
}, info) => {
  test.setTimeout(115000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');

  if (info.project.name === 'chromium') await page.screenshot(image('screenshots/01-title.png'));
  await expect(page.getByTestId('new-game')).toBeVisible();
  await page.getByTestId('new-game').tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.ghost-hand')).toBeVisible();
  if (info.project.name === 'chromium')
    await page.screenshot(image('screenshots/02-onboarding.png'));

  const visualTokens = await page.locator('.shell').evaluate((el) => {
    const s = getComputedStyle(el);
    const card = document.querySelector<HTMLElement>('.tower-card')!;
    const cs = getComputedStyle(card);
    return {
      bg: s.backgroundColor,
      color: s.color,
      cardRadius: cs.borderRadius,
      cardBorder: cs.borderColor,
      cardShadow: cs.boxShadow,
      font: s.fontFamily,
    };
  });
  expect(visualTokens.bg).toContain('20, 16, 32');
  expect(visualTokens.color).toContain('239, 232, 216');
  expect(visualTokens.cardRadius).toBe('12px');
  expect(visualTokens.cardBorder).toContain('60, 52, 90');
  expect(visualTokens.cardShadow).toContain('124, 224, 195');
  expect(visualTokens.font).toMatch(/ui-sans-serif/i);

  // A cancelled pointer gesture is a preview only; it must not spend light.
  const beforeDrag = await garden(page);
  const amber = page.locator('[data-lamp="amber"]');
  const box = await amber.boundingBox();
  if (!box) throw new Error('Amber tower card has no touch box.');
  await page.mouse.move(box.x + 8, box.y + 8);
  await page.mouse.down();
  await page.mouse.move(2, 2, { steps: 3 });
  await page.mouse.up();
  expect((await garden(page)).lamps).toHaveLength(beforeDrag.lamps.length);
  await amber.tap();
  await expect(page.locator('.ghost-hand')).toHaveCount(0);
  expect((await garden(page)).lamps).toHaveLength(beforeDrag.lamps.length + 1);
  expect((await garden(page)).lamps[0].slot).toBe(5);

  await plant(page, 6, 'moon');
  await plant(page, 9, 'prism');
  await page.locator('[data-action="risk"]').tap();
  await expect(page.locator('[data-action="risk"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-action="wave"]').tap();
  await expect(page.locator('[data-testid="game-board"] canvas')).toBeVisible();
  await advanceUntil(page, (g) => (g.bestChain ?? 0) >= 4 || g.status !== 'wave', 30);
  expect((await garden(page)).bestChain).toBeGreaterThanOrEqual(4);
  expect((await garden(page)).status).toBe('wave');
  if (info.project.name === 'chromium') await page.screenshot(image('screenshots/03-gameplay.png'));

  const mobileLayout = await page.evaluate(() => {
    const board = document
      .querySelector<HTMLElement>('[data-testid="game-board"]')!
      .getBoundingClientRect();
    const dock = document.querySelector<HTMLElement>('.dock-area')!.getBoundingClientRect();
    const buttons = [
      ...document.querySelectorAll<HTMLButtonElement>(
        '[data-slot], .tower-card, .wave-actions button',
      ),
    ];
    return {
      board: { x: board.x, y: board.y, width: board.width, height: board.height },
      dockTop: dock.top,
      sizes: buttons.map((button) => {
        const r = button.getBoundingClientRect();
        return { w: r.width, h: r.height };
      }),
    };
  });
  expect(mobileLayout.board.width).toBeCloseTo(440, 0);
  expect(mobileLayout.board.height).toBeCloseTo(956, 0);
  expect(mobileLayout.dockTop).toBeGreaterThan(500);
  expect(mobileLayout.sizes.every((size) => size.w >= 44 && size.h >= 44)).toBe(true);

  // Complete the first stage by continuing to use the in-app wave button.
  await advanceUntil(page, (g) => g.status !== 'wave', 70);
  let state = await garden(page);
  while (state.status === 'build' && state.wave < 3) {
    await page.locator('[data-action="wave"]').tap();
    state = await advanceUntil(page, (g) => g.status !== 'wave', 70);
  }
  expect(state.status).toBe('win');
  await page.getByTestId('next').tap();
  expect((await garden(page)).garden).toBe(1);

  // A fresh, deliberately weak moon-only build must reach the genuine game-over dialog.
  await page.getByTestId('pause').tap();
  await page.getByTestId('restart').tap();
  await plant(page, 0, 'moon');
  for (let i = 0; i < 8; i++) {
    state = await garden(page);
    if (state.status === 'loss') break;
    if (state.status === 'build') await page.locator('[data-action="risk"]').tap();
    if (state.status === 'build') await page.locator('[data-action="wave"]').tap();
    await advanceUntil(page, (g) => g.status !== 'wave', 70);
  }
  await expect(page.getByRole('dialog', { name: /garden over/i })).toBeVisible();
  if (info.project.name === 'chromium') await page.screenshot(image('screenshots/04-gameover.png'));
  // Measure with the runner's real monotonic clock, not the paused browser clock.
  const retryStarted = performance.now();
  await page.evaluate(() =>
    document.querySelector<HTMLButtonElement>('[data-testid="restart"]')!.click(),
  );
  await page.clock.runFor(32);
  expect((await garden(page)).status).toBe('build');
  const retryMs = performance.now() - retryStarted;
  expect(retryMs).toBeLessThan(1500);
  expect(errors).toEqual([]);
  console.info(`Mobile retry rendered in ${retryMs.toFixed(2)} ms`);
  await expect(page.locator('[data-testid="game-board"]')).toBeVisible();
});
