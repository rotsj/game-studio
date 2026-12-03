import { test, expect, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { start, missions, type State } from '../src/rules';
import { solve } from './solver';
const state = (page: Page): Promise<State> =>
  page.evaluate(() => JSON.parse(localStorage.getItem('rookwake-save')!).state);
const tap = (page: Page, x: number, y: number) => page.locator(`[data-cell="${x},${y}"]`).tap();
test('frame one, hold preview, chain reward, win, near miss and instant retry', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await mkdir('evidence', { recursive: true });
  await page.goto('/');
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.hint-target')).toHaveCount(1);
  await expect(page.locator('.ghost-gesture')).toHaveCount(1);
  const shot = async (name: string) => {
    await page
      .locator('.rook-piece')
      .evaluateAll((elements) =>
        Promise.all(
          elements.flatMap((el) => el.getAnimations().map((a) => a.finished.catch(() => {}))),
        ),
      );
    await page.screenshot({
      path: `evidence/${info.project.name === 'chromium' ? '' : 'webkit-'}${name}.png`,
    });
  };
  await shot('onboarding');
  const first = (await page.locator('[data-cell="2,3"]').boundingBox())!;
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await expect(page.locator('.ghost-gesture')).toHaveCount(0);
  await expect(page.locator('#preview')).toContainText('Chain ×1');
  expect((await state(page)).turn).toBe(0);
  await page.waitForTimeout(100);
  expect(
    await page
      .locator('[data-cell="2,3"]')
      .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a),
  ).toBeGreaterThan(1.05);
  await shot('preview');
  await page.mouse.up();
  expect((await state(page)).rescued).toBe(1);
  await tap(page, 4, 3);
  expect((await state(page)).chain).toBe(2);
  await tap(page, 4, 1);
  const chained = await state(page);
  expect(chained.chain).toBe(3);
  expect(chained.ward).toBe(1);
  expect(chained.bonusTurns).toBe(1);
  await shot('gameplay');
  await page.reload();
  await expect(page.getByTestId('game-board')).toBeVisible();
  expect(await state(page)).toEqual(chained);
  await tap(page, 4, 0);
  await expect(page.getByRole('dialog')).toContainText('WATCH COMPLETE');
  expect((await state(page)).status).toBe('win');
  await shot('victory');
  await page.getByTestId('next').tap();
  expect((await state(page)).mission).toBe(1);
  await page.getByTestId('chart').tap();
  await page.locator('[data-mission="0"]').tap();
  await shot('title');
  await page.getByTestId('new-game').tap();
  for (let i = 0; i < 3; i++) await page.getByTestId('wait').tap();
  await tap(page, 2, 3);
  await tap(page, 4, 3);
  await tap(page, 4, 1);
  await page.getByTestId('wait').tap();
  await expect(page.getByRole('dialog')).toContainText('THE TIDE WON');
  expect((await state(page)).lanterns).toHaveLength(0);
  await shot('gameover');
  const retryMs = await page.evaluate(async () => {
    const begin = performance.now();
    document.querySelector<HTMLButtonElement>('[data-testid="restart"]')!.click();
    await new Promise(requestAnimationFrame);
    return performance.now() - begin;
  });
  expect(retryMs).toBeLessThan(300);
  expect((await state(page)).turn).toBe(0);
  await writeFile(
    `evidence/${info.project.name}-retry.json`,
    JSON.stringify(
      {
        retryToNextFrameMs: retryMs,
        viewport: [440, 956],
        note: 'Desktop mobile emulation, not physical iPhone timing.',
      },
      null,
      2,
    ),
  );
  expect(errors).toEqual([]);
});

test('drag from rook previews, cancels cleanly, and commits exactly once', async ({
  page,
  context,
}, info) => {
  test.skip(
    info.project.name !== 'chromium',
    'CDP touch sequences are Chromium-only; WebKit uses real touchscreen taps in campaign tests.',
  );
  await page.goto('/');
  const cdp = await context.newCDPSession(page);
  const center = async (selector: string) => {
    const b = (await page.locator(selector).boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const from = await center('[data-cell="2,5"]'),
    to = await center('[data-cell="2,3"]');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
  await expect(page.locator('#preview')).toContainText('Chain ×1');
  expect((await state(page)).turn).toBe(0);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  expect((await state(page)).turn).toBe(0);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  expect((await state(page)).turn).toBe(1);
  expect((await state(page)).rook).toEqual({ x: 2, y: 3 });
});

for (let mission = 0; mission < missions.length; mission++) {
  test(`watch ${mission + 1}: ${missions[mission].name} completes through touch input`, async ({
    page,
  }) => {
    await page.addInitScript(
      ({ count, mission }) => {
        localStorage.setItem(
          'rookwake-save',
          JSON.stringify({
            version: 4,
            state: null,
            unlocked: count - 1,
            medals: Array(count).fill(0),
            settings: { music: false, sfx: false, reducedMotion: true },
            tutorial: true,
          }),
        );
        sessionStorage.setItem('qa-mission', String(mission));
      },
      { count: missions.length, mission },
    );
    await page.goto('/');
    await page.getByTestId('chart').tap();
    await page.locator(`[data-mission="${mission}"]`).tap();
    await page.getByTestId('new-game').tap();
    const solution = solve(start(mission));
    expect(solution).not.toBeNull();
    for (const [step, action] of solution!.actions.entries()) {
      if (action === 'wait') await page.getByTestId('wait').tap();
      else await tap(page, action.x, action.y);
      if (mission === 12 && step === 1) await page.screenshot({ path: 'evidence/storm-shelf.png' });
    }
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await state(page)).toEqual(solution!.state);
    if (mission === missions.length - 1)
      await expect(page.getByRole('dialog')).toContainText('THE COAST IS ALIGHT');
  });
}

test('keyboard moves retain tile focus and pause makes the chart inert', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-cell="2,3"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-cell="2,3"]')).toBeFocused();
  expect((await state(page)).turn).toBe(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('main')).toHaveAttribute('inert', '');
  await expect(page.getByTestId('resume')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
