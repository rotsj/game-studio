import { test, expect, type Page } from '@playwright/test';

async function begin(page: Page) {
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
}

test('starts directly on the trail, previews a held card, and commits only on release', async ({
  page,
}) => {
  await page.setViewportSize({ width: 440, height: 956 });
  await page.goto('/');
  await begin(page);
  await expect(page.getByTestId('ghost-gesture')).toBeVisible();
  const card = page.locator('[data-card]').first();
  const before = await page.evaluate(
    () => JSON.parse(localStorage.getItem('bramble-atlas-profile')!).run.hand,
  );
  const box = await card.boundingBox();
  if (!box) throw Error('First living page is not visible');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(card).toHaveAttribute('data-previewing', 'true');
  await expect(page.getByTestId('ghost-gesture')).toHaveCount(0);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('bramble-atlas-profile')!).run.hand),
  ).toEqual(before);
  await page.mouse.up();
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('bramble-atlas-profile')!).run.hand),
    )
    .not.toEqual(before);
});

test('a cancelled touch preview leaves the card and run unchanged', async ({ page }) => {
  await page.setViewportSize({ width: 440, height: 956 });
  await page.goto('/');
  await begin(page);
  const card = page.locator('[data-card]').first();
  const before = await page.evaluate(() => localStorage.getItem('bramble-atlas-profile'));
  const box = await card.boundingBox();
  if (!box) throw Error('First living page is not visible');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(card).toHaveAttribute('data-previewing', 'true');
  await card.dispatchEvent('pointercancel', { pointerId: 1, pointerType: 'mouse' });
  await expect(card).not.toHaveAttribute('data-previewing', 'true');
  await page.mouse.move(-10, -10);
  await page.mouse.up();
  expect(await page.evaluate(() => localStorage.getItem('bramble-atlas-profile'))).toBe(before);
});

test('pause, resume, settings, and saved continuation retain the active trail', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await begin(page);
  const trail = await page.locator('.journey').getAttribute('aria-label');
  await page.getByTestId('pause').tap();
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.getByTestId('settings').tap();
  const reduced = page.getByTestId('reducedMotion');
  await expect(reduced).toBeVisible();
  const wasReduced = await reduced.isChecked();
  await reduced.setChecked(!wasReduced);
  await page.getByTestId('back').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('continue')).toBeVisible();
  await page.getByTestId('continue').tap();
  await expect(page.locator('.journey')).toHaveAttribute('aria-label', trail!);
  expect(errors).toEqual([]);
});

test('portrait viewports keep the cover and game controls inside the screen', async ({ page }) => {
  for (const size of [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 440, height: 956 },
  ]) {
    await page.setViewportSize(size);
    await page.goto('/');
    await expect(page.getByTestId('new-game')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    await begin(page);
    await expect(page.getByTestId('pause')).toBeVisible();
    const turn = await page.evaluate(
      () => JSON.parse(localStorage.getItem('bramble-atlas-profile')!).run.turn,
    );
    await page.locator('[data-action="end-turn"]').tap();
    await expect
      .poll(() =>
        page.evaluate(() => JSON.parse(localStorage.getItem('bramble-atlas-profile')!).run.turn),
      )
      .toBeGreaterThan(turn);
    await page.screenshot({ path: `evidence/portrait-${size.width}.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
  }
});

test('production service worker precaches an offline launch', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('new-game')).toBeVisible();
  await begin(page);
  await context.setOffline(false);
});

test('corrupt storage and suspension recover without an uncaught exception', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    };
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await begin(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.getByTestId('resume').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  expect(errors).toEqual([]);
});

test('corrupt saved JSON returns to a playable cover', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bramble-atlas-profile', '{not json'));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  await begin(page);
  expect(errors).toEqual([]);
});
