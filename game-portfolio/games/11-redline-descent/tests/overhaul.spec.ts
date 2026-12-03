import { expect, test, type Page } from '@playwright/test';
import { readFileSync, mkdirSync } from 'node:fs';
import { currentRoom, draft, fresh, step, type Run } from '../src/game';
const key = 'redline-descent-save';
const state = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('redline-descent-save')!).run as Run);
async function freeze(page: Page) {
  await page.clock.install({ time: new Date('2026-12-03T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-03T12:00:01Z'));
}
async function snapshot(page: Page, name: string, browser: string) {
  // The canonical requested screenshots are Chromium; WebKit has separate comparison files.
  mkdirSync('screenshots', { recursive: true });
  await page.screenshot({
    path: `screenshots/${browser === 'chromium' ? '' : `${browser}-`}${name}.png`,
    fullPage: true,
  });
}
async function visibleTouchHierarchy(page: Page) {
  const result = await page.locator('button:visible').evaluateAll((buttons) =>
    buttons.map((b) => {
      const r = b.getBoundingClientRect();
      return {
        text: b.textContent,
        width: r.width,
        height: r.height,
        top: r.top,
        bottom: r.bottom,
      };
    }),
  );
  for (const button of result) {
    expect(button.width, button.text ?? '').toBeGreaterThanOrEqual(44);
    expect(button.height, button.text ?? '').toBeGreaterThanOrEqual(44);
    expect(button.top).toBeGreaterThanOrEqual(0);
    expect(button.bottom).toBeLessThanOrEqual(957);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(440);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(956);
}

test('mobile overhaul: frame-one cues, touch combo, stage clear, earned loss and instant retry', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await freeze(page);
  await page.goto('/');
  await snapshot(page, '01-title', info.project.name);
  await visibleTouchHierarchy(page);
  await page.getByTestId('new-game').tap();
  await page.clock.runFor(32);
  await expect(page.locator('.run')).toHaveAttribute('data-onboarding', 'true');
  await expect(page.locator('.ghost-hand')).toBeVisible();
  await expect(page.getByTestId('tutorial-start')).toHaveCount(0);
  await page.clock.runFor(1000);
  expect((await state(page)).y).toBe(0);
  await snapshot(page, '02-onboarding', info.project.name);
  await visibleTouchHierarchy(page);
  const rects = await page
    .locator('.rail-left,.rail-right,.steer-zone,.fire-pad')
    .evaluateAll((es) =>
      es.map((e) => {
        const r = e.getBoundingClientRect();
        return { x: r.x, right: r.right, y: r.y, bottom: r.bottom };
      }),
    );
  expect(rects[0].right).toBeLessThan(66);
  expect(rects[1].x).toBeGreaterThan(374);
  expect(rects[2].right).toBeLessThan(rects[3].x);
  await page.locator('[data-action=shoot]').tap();
  expect((await state(page)).kills).toBe(1);
  await expect(page.locator('.ghost-hand')).toHaveCount(0);
  await page
    .locator('[data-action=right]')
    .dispatchEvent('pointerdown', { pointerId: 11, pointerType: 'touch' });
  await page.clock.runFor(2520);
  await page
    .locator('[data-action=right]')
    .dispatchEvent('pointerup', { pointerId: 11, pointerType: 'touch' });
  const combo = await state(page);
  expect(combo.combo).toBeGreaterThanOrEqual(2);
  await expect(page.getByTestId('combo')).not.toHaveText('×1');
  await snapshot(page, '03-gameplay', info.project.name);
  await page.clock.runFor(7000);
  await expect(page.locator('.draft')).toBeVisible();
  const cleared = await state(page);
  expect(cleared.room).toBe(1);
  expect(cleared.stageBonus).toBeGreaterThan(0);
  await page.locator('[data-draft]').first().tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  expect((await state(page)).room).toBe(1);
  // Replay only legal actions to find the final live tick of a failed run. Never inject a lost flag.
  let r = fresh(1),
    previous = r;
  for (let n = 0; n < 6000 && r.status !== 'lost'; n++) {
    previous = r;
    r = r.status === 'draft' ? draft(r, r.pending[0]) : step(r, 0, false);
  }
  expect(r.status).toBe('lost');
  expect(previous.status).toBe('play');
  expect(step(previous, 0, false).status).toBe('lost');
  await page.getByTestId('pause').tap();
  await page.evaluate(
    ({ key, r }) =>
      localStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          run: r,
          best: r.room,
          settings: { music: false, sfx: false, reducedMotion: true },
          suit: r.suit,
        }),
      ),
    { key, r: previous },
  );
  await page.reload();
  await page.getByTestId('continue').tap();
  await page.clock.runFor(120);
  await expect(page.locator('.result')).toBeVisible();
  await snapshot(page, '04-gameover', info.project.name);
  await visibleTouchHierarchy(page);
  expect((await state(page)).status).toBe('lost');
  const retryMs = await page.getByTestId('restart').evaluate((b) => {
    const start = performance.now();
    (b as HTMLButtonElement).click();
    return performance.now() - start;
  });
  expect(retryMs).toBeLessThan(300);
  await expect(page.getByTestId('game-board')).toBeVisible();
  expect((await state(page)).room).toBe(0);
  expect((await state(page)).hp).toBe(8);
  expect(errors).toEqual([]);
});

test('manifest LUT, square chamfer frames and independent simultaneous thumbs', async ({
  page,
}) => {
  const allowed = new Set(['#12131a', '#1f222e', '#f2f5f7', '#feae34', '#e43b44']);
  for (const file of [
    'src/style.css',
    'src/art.ts',
    'src/platform.ts',
    'public/icon.svg',
    'index.html',
    'public/manifest.webmanifest',
  ]) {
    const pigments = readFileSync(file, 'utf8').match(/#[\da-f]{6}\b/gi) ?? [];
    for (const pigment of pigments)
      expect(allowed.has(pigment.toLowerCase()), `${file}: ${pigment}`).toBe(true);
  }
  await freeze(page);
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  const frame = await page.locator('.fire-pad').evaluate((e) => {
    const s = getComputedStyle(e);
    return {
      radius: s.borderRadius,
      border: s.borderColor,
      width: s.borderWidth,
      shadow: s.boxShadow,
      clip: s.clipPath,
    };
  });
  expect(frame.radius).toBe('0px');
  expect(frame.border).toBe('rgb(254, 174, 52)');
  expect(frame.width).toBe('2px');
  expect(frame.shadow).toBe('none');
  expect(frame.clip).toContain('polygon');
  const right = page.locator('[data-action=right]'),
    fire = page.locator('[data-action=shoot]');
  await right.dispatchEvent('pointerdown', { pointerId: 2, pointerType: 'touch' });
  await fire.dispatchEvent('pointerdown', { pointerId: 3, pointerType: 'touch' });
  await page.clock.runFor(240);
  const during = await state(page);
  expect(during.shots).toBeGreaterThan(0);
  expect(during.x).toBeGreaterThan(50);
  await fire.dispatchEvent('pointerup', { pointerId: 3, pointerType: 'touch' });
  await page.clock.runFor(240);
  const continuing = await state(page);
  expect(continuing.vx).toBeGreaterThan(during.vx);
  expect(continuing.shots).toBe(during.shots);
  await right.dispatchEvent('pointercancel', { pointerId: 2, pointerType: 'touch' });
  await page.clock.runFor(120);
  expect((await state(page)).vx).toBe(continuing.vx);
  expect(currentRoom(await state(page)).id).toBe(0);
});

test('native mobile multi-touch keeps steering after the firing thumb lifts', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'Native multi-touch injection uses the Chromium input protocol.',
  );
  await freeze(page);
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  const right = await page.locator('[data-action=right]').boundingBox(),
    fire = await page.locator('[data-action=shoot]').boundingBox();
  const steering = { x: right!.x + right!.width / 2, y: right!.y + right!.height / 2, id: 11 };
  const firing = { x: fire!.x + fire!.width / 2, y: fire!.y + fire!.height / 2, id: 12 };
  const input = await page.context().newCDPSession(page);
  await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [steering] });
  await input.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [steering, firing],
  });
  await page.clock.runFor(240);
  const both = await state(page);
  expect(both.shots).toBeGreaterThan(0);
  expect(both.x).toBeGreaterThan(50);
  await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [firing] });
  await page.clock.runFor(240);
  const one = await state(page);
  await expect(page.locator('.fire-pad')).not.toHaveClass(/pressed/);
  await expect(page.locator('[data-action=right]')).toHaveClass(/pressed/);
  expect(one.shots).toBe(both.shots);
  expect(one.vx).toBeGreaterThan(both.vx);
  await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await input.detach();
});
