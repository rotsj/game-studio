import { test, expect, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { makeChart, suggestedTurn, turn } from '../src/game';

async function begin(page: Page) {
  const continueButton = page.getByTestId('continue');
  if (await continueButton.count()) await continueButton.tap();
  else await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
}
const state = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('tideglass-save')!).current);

test('first-touch teaching, surge, victory, near miss and instant retry', async ({
  page,
}, info) => {
  await mkdir('evidence', { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = (name: string) =>
    page.screenshot({
      path: `evidence/${info.project.name === 'chromium' ? '' : 'webkit-'}${name}.png`,
      fullPage: true,
    });
  await page.goto('/');
  await shot('title');
  await begin(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.ghost-gesture')).toHaveCount(1);
  await expect(page.locator('.hinted')).toHaveCount(1);
  await shot('onboarding');
  let chart = makeChart(0);
  let i = suggestedTurn(chart);
  await page.locator(`[data-tile="${i}"]`).tap();
  chart = turn(chart, i);
  await expect(page.locator('.ghost-gesture')).toHaveCount(0);
  expect((await state(page)).used).toBe(1);
  i = suggestedTurn(chart);
  await page.locator(`[data-tile="${i}"]`).tap();
  chart = turn(chart, i);
  expect(chart.combo).toBeGreaterThanOrEqual(2);
  await expect(page.getByTestId('combo')).toContainText('2');
  await shot('gameplay');
  while (chart.status === 'playing') {
    i = suggestedTurn(chart);
    expect(i).toBeGreaterThanOrEqual(0);
    await page.locator(`[data-tile="${i}"]`).tap();
    chart = turn(chart, i);
  }
  await expect(page.getByRole('dialog')).toContainText('Beautifully connected');
  await shot('victory');
  await page.getByTestId('restart').tap();
  // Two extra turns on the first rotary leave exactly one dry tile at the budget edge.
  for (const move of [11, 11, 11, 12]) await page.locator(`[data-tile="${move}"]`).tap();
  await expect(page.getByRole('dialog')).toContainText('One turn away.');
  await expect(page.getByRole('dialog')).toContainText('THE TIDE RAN OUT');
  await shot('gameover');
  // Measure from real pointerup to the first painted reset board, independent of Playwright polling.
  await page.evaluate(() => {
    const w = window as unknown as { retryMs: number };
    const button = document.querySelector('[data-testid=restart]')!;
    button.addEventListener(
      'pointerup',
      () => {
        const at = performance.now();
        requestAnimationFrame(() => {
          w.retryMs = performance.now() - at;
        });
      },
      { once: true },
    );
  });
  await page.getByTestId('restart').tap();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await state(page)).used).toBe(0);
  await expect
    .poll(() => page.evaluate(() => typeof (window as unknown as { retryMs: number }).retryMs))
    .toBe('number');
  const retryMs = await page.evaluate(() => (window as unknown as { retryMs: number }).retryMs);
  expect(retryMs).toBeLessThan(300);
  await writeFile(
    `evidence/${info.project.name}-interaction.json`,
    JSON.stringify({ viewport: [440, 956], retryMs, errors }, null, 2),
  );
  expect(errors).toEqual([]);
});

test('press previews without spending a move, cancel reverts, release commits once', async ({
  page,
}, info) => {
  await page.goto('/');
  await begin(page);
  const i = suggestedTurn(makeChart(0));
  const tile = page.locator(`[data-tile="${i}"]`);
  const box = (await tile.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  // Native held touch in Chromium; WebKit uses its supported mouse hold alongside touchscreen taps.
  const client = info.project.name === 'chromium' ? await page.context().newCDPSession(page) : null;
  const down = async () => {
    if (client)
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y }],
      });
    else {
      await page.mouse.move(x, y);
      await page.mouse.down();
    }
  };
  const up = async () => {
    if (client)
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.mouse.up();
  };
  await down();
  await expect(page.locator('.board')).toHaveClass(/previewing/);
  await expect(page.locator('#preview-layer .pressed')).toHaveCount(1);
  expect((await state(page)).used).toBe(0);
  expect(
    await page
      .locator('#preview-layer .pressed .tile-body')
      .evaluate((el) => getComputedStyle(el).transform),
  ).not.toBe('none');
  await page.screenshot({
    path: `evidence/${info.project.name}-touch-preview.png`,
    fullPage: true,
  });
  if (client)
    await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  else {
    await page.mouse.move(5, 5);
    await page.mouse.up();
  }
  await expect(page.locator('.board')).not.toHaveClass(/previewing/);
  expect((await state(page)).used).toBe(0);
  await down();
  await up();
  expect((await state(page)).used).toBe(1);
  await client?.detach();
});

test('pause, resume, restart and saved continuation', async ({ page }) => {
  await page.goto('/');
  await begin(page);
  await page.locator(`[data-tile="${suggestedTurn(makeChart(0))}"]`).tap();
  const before = await state(page);
  await page.getByTestId('pause').tap();
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.getByTestId('resume').tap();
  await page.reload();
  await begin(page);
  expect(await state(page)).toEqual(before);
  await page.getByTestId('pause').tap();
  await page.getByTestId('restart').tap();
  expect((await state(page)).used).toBe(0);
});

test('audio and reduced-motion preferences persist; about is reachable', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('settings').tap();
  await page.getByTestId('settings').tap(); // Reopening settings must retain its return screen.
  const music = page.getByTestId('music'),
    sfx = page.getByTestId('sfx');
  const originalMusic = await music.isChecked(),
    originalSfx = await sfx.isChecked();
  await music.setChecked(!originalMusic);
  await sfx.setChecked(!originalSfx);
  await page.locator('[data-setting=reducedMotion]').setChecked(true);
  await expect(page.locator('#app')).toHaveClass('reduced');
  await page.reload();
  await page.getByTestId('settings').tap();
  await expect(music).toBeChecked({ checked: !originalMusic });
  await expect(sfx).toBeChecked({ checked: !originalSfx });
  await page.getByTestId('back').tap();
  await page.getByTestId('credits').tap();
  await expect(page.getByTestId('back')).toBeVisible();
});

test('portrait controls fit safe viewports and have usable touch sizes', async ({ page }) => {
  for (const size of [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 440, height: 956 },
  ]) {
    await page.setViewportSize(size);
    await page.goto('/');
    await begin(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    const board = (await page.getByTestId('game-board').boundingBox())!;
    expect(board.y + board.height).toBeLessThan(size.height);
    const pause = (await page.getByTestId('pause').boundingBox())!;
    expect(pause.width).toBeGreaterThanOrEqual(44);
    const tile = (await page.locator('[data-tile]').first().boundingBox())!;
    expect(tile.width).toBeGreaterThanOrEqual(44);
  }
});

test('production offline launch preserves and plays the saved chart', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const manifest = await page.evaluate(async () =>
    fetch(document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href).then((r) =>
      r.json(),
    ),
  );
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
  await begin(page);
  await page.locator(`[data-tile="${suggestedTurn(makeChart(0))}"]`).tap();
  const saved = await state(page);
  await context.setOffline(true);
  await page.reload();
  await begin(page);
  expect(await state(page)).toEqual(saved);
  await page.locator(`[data-tile="${suggestedTurn(saved)}"]`).tap();
  expect((await state(page)).used).toBe(saved.used + 1);
  await context.setOffline(false);
});

test('corrupt saves and storage denial recover; suspension pauses play', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await begin(page);
  await page.evaluate(() => localStorage.setItem('tideglass-save', '{bad json'));
  await page.reload();
  await begin(page);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    };
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.evaluate(() =>
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }),
  );
  await page.getByTestId('resume').tap();
  await page.locator(`[data-tile="${suggestedTurn(makeChart(0))}"]`).tap();
  await expect(page.getByTestId('turns')).toContainText(String(makeChart(0).budget - 1));
  expect(errors).toEqual([]);
});
