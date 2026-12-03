import { test, expect, type Page } from '@playwright/test';

async function begin(page: Page) {
  await page.getByTestId('new-game').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
}

test('starts directly at the kiln, fires a selected pair, then pauses, retries, and continues a save', async ({
  page,
}) => {
  const errors: string[] = [];
  const failures: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) failures.push(`${response.url()}: ${response.status()}`);
  });

  await page.goto('/');
  await begin(page);
  await expect(page.getByTestId('ghost-gesture')).toBeVisible();
  await page.getByTestId('pot-0').click();
  await page.getByTestId('pot-1').click();
  await expect(page.getByTestId('fire')).toContainText('2 pieces');
  await page.getByTestId('fire').click();
  await expect(page.getByTestId('score')).toHaveText('9');
  await expect(page.getByTestId('combo')).toContainText('×1');
  await expect(page.getByTestId('ghost-gesture')).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('kilnkeeper-save')!).version))
    .toBe(5);

  await page.getByTestId('pause').click();
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.getByTestId('resume').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await page.getByTestId('pause').click();
  await page.getByTestId('restart').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await page.getByTestId('pause').click();
  await page.locator('button').filter({ hasText: 'Workshop door' }).click();
  await expect(page.getByTestId('continue')).toBeVisible();
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  expect(errors).toEqual([]);
  expect(failures).toEqual([]);
});

test('sound and motion settings persist, and maker notes are reachable', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('settings').click();
  const music = page.getByTestId('music');
  const sfx = page.getByTestId('sfx');
  const motion = page.getByTestId('motion');
  const initial = [await music.isChecked(), await sfx.isChecked(), await motion.isChecked()];
  await music.setChecked(!initial[0]);
  await sfx.setChecked(!initial[1]);
  await motion.setChecked(!initial[2]);
  await page.reload();
  await page.getByTestId('settings').click();
  await expect(music).toBeChecked({ checked: !initial[0] });
  await expect(sfx).toBeChecked({ checked: !initial[1] });
  await expect(motion).toBeChecked({ checked: !initial[2] });
  await page.getByTestId('back').click();
  await page.getByTestId('credits').click();
  await expect(page.getByTestId('back')).toBeVisible();
});

test('portrait play remains touch-safe without horizontal overflow', async ({ page }) => {
  for (const size of [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 440, height: 956 },
  ]) {
    await page.setViewportSize(size);
    await page.goto('/');
    await expect(page.getByTestId('new-game')).toBeVisible();
    await begin(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    for (const target of [
      page.getByTestId('pot-0'),
      page.getByTestId('stoke'),
      page.getByTestId('fire'),
    ]) {
      const box = await target.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    if (size.width === 440) {
      for (const target of [
        page.getByTestId('pause'),
        page.getByTestId('pot-0'),
        page.getByTestId('stoke'),
        page.getByTestId('fire'),
      ]) {
        const box = await target.boundingBox();
        expect(box?.x).toBeGreaterThanOrEqual(0);
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(size.width);
        expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(size.height);
      }
    }
  }
});

test('production service worker precaches a complete offline launch', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!;
    return fetch(link.href).then((response) => response.json());
  });
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
  await context.setOffline(true);
  await page.reload();
  await begin(page);
  await context.setOffline(false);
});

test('corrupt saves recover without uncaught errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await begin(page);
  await page.evaluate(() => localStorage.setItem('kilnkeeper-save', '{bad json'));
  await page.reload();
  await begin(page);
  expect(errors).toEqual([]);
});

test('storage denial remains playable and a suspended firing opens the pause sheet', async ({
  page,
}) => {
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
  await page.getByTestId('resume').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  expect(errors).toEqual([]);
});

test('standalone safe areas leave the entire action deck above the home indicator', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--safe-top', '62px');
    document.documentElement.style.setProperty('--safe-bottom', '34px');
  });
  await begin(page);
  const pause = (await page.getByTestId('pause').boundingBox())!;
  const fire = (await page.getByTestId('fire').boundingBox())!;
  expect(pause.y).toBeGreaterThanOrEqual(62);
  expect(fire.y + fire.height).toBeLessThanOrEqual(956 - 34);
});
