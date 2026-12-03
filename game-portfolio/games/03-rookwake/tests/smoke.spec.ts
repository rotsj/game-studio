import { test, expect, type Page } from '@playwright/test';

async function expectBoard(page: Page) {
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.locator('[data-cell="2,3"]')).toBeVisible();
}

async function moveToFirstLantern(page: Page) {
  await page.locator('[data-cell="2,3"]').tap();
}

test('opens directly on a playable chart and makes the first move clear', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expectBoard(page);
  await expect(page.locator('.veil')).toHaveCount(0);
  await expect(page.locator('.hint-target')).toBeVisible();
  await page.screenshot({ path: `evidence/${info.project.name}-smoke-title.png`, fullPage: true });
  const tile = page.locator('[data-cell="2,3"]');
  const box = await tile.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await expect(page.locator('#route')).toHaveAttribute('d', /M/);
  await expect(page.locator('.ghost-piece')).toBeVisible();
  await page.screenshot({
    path: `evidence/${info.project.name}-smoke-onboarding.png`,
    fullPage: true,
  });
  await page.mouse.up();
  await expect(page.getByTestId('combo')).toContainText('×1');
  await page.screenshot({
    path: `evidence/${info.project.name}-smoke-gameplay.png`,
    fullPage: true,
  });
  expect(errors).toEqual([]);
});

test('chart, settings, pause, restore, and retry remain one-touch flows', async ({ page }) => {
  await page.goto('/');
  await expectBoard(page);
  await page.getByTestId('chart').click();
  await expect(page.getByTestId('new-game')).toBeVisible();
  await page.getByTestId('settings').click();
  await expect(page.getByTestId('music')).toBeVisible();
  await page.getByTestId('back').first().click();
  await page.getByTestId('back').first().click();
  await expectBoard(page);
  await page.getByTestId('pause').click();
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.getByTestId('resume').click();
  await expectBoard(page);
  await moveToFirstLantern(page);
  await page.reload();
  await expectBoard(page);
  await expect(page.getByTestId('combo')).toContainText('×1');
  await page.getByTestId('pause').click();
  await page.getByTestId('restart').click();
  await expectBoard(page);
});

test('a close loss offers immediate retry', async ({ page }, info) => {
  await page.goto('/');
  for (let i = 0; i < 12; i++) {
    if (await page.locator('.result.loss').count()) break;
    await page.getByTestId('wait').click();
  }
  await expect(page.locator('.result.loss')).toBeVisible();
  await page.screenshot({
    path: `evidence/${info.project.name}-smoke-gameover.png`,
    fullPage: true,
  });
  await expect(page.getByTestId('restart')).toBeVisible();
  await page.getByTestId('restart').click();
  await expectBoard(page);
});

test('portrait viewports keep gameplay controls fully on screen', async ({ page }) => {
  for (const viewport of [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 440, height: 956 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expectBoard(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1),
    ).toBe(true);
    for (const id of ['pause', 'wait', 'chart', 'sound']) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box, `${id} must render`).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
    }
  }
});

test('music and bell settings persist independently', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('chart').click();
  await page.getByTestId('settings').click();
  const music = page.getByTestId('music');
  const sfx = page.getByTestId('sfx');
  const originalMusic = await music.isChecked();
  const originalSfx = await sfx.isChecked();
  await music.setChecked(!originalMusic);
  await sfx.setChecked(!originalSfx);
  await page.reload();
  await page.getByTestId('chart').click();
  await page.getByTestId('settings').click();
  await expect(music).toBeChecked({ checked: !originalMusic });
  await expect(sfx).toBeChecked({ checked: !originalSfx });
});

test('offline launch and corrupt save recovery are survivable', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expectBoard(page);
  await context.setOffline(false);
  await page.evaluate(() => localStorage.setItem('rookwake-save', '{invalid json'));
  await page.reload();
  await expectBoard(page);
});

test('backgrounding pauses an active rescue even when saving is denied', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    };
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expectBoard(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.getByTestId('resume').click();
  await expectBoard(page);
  expect(errors).toEqual([]);
});
