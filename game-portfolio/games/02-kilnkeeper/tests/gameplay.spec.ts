import { test, expect, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

async function pair(page: Page, ids: number[]) {
  for (const id of ids) await page.getByTestId('pot-' + id).tap();
  await page.getByTestId('fire').tap();
}

test('wordless first move, physical press preview, perfect chain, and commission progression', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.screenshot({
    path: 'evidence/' + (info.project.name === 'chromium' ? 'title' : 'webkit-title') + '.png',
  });
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('ghost-gesture')).toBeVisible();
  await expect(page.locator('dialog')).toHaveCount(0);
  await expect(page.getByTestId('fire')).toBeDisabled();
  await page.screenshot({
    path:
      'evidence/' +
      (info.project.name === 'chromium' ? 'onboarding' : 'webkit-onboarding') +
      '.png',
  });
  const tile = page.getByTestId('pot-0');
  const box = (await tile.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5);
  await page.mouse.down();
  await expect(tile).toHaveAttribute('data-pressed', 'true');
  await expect(page.getByTestId('ghost-gesture')).toHaveCount(0);
  await expect(page.locator('.kiln-pots .loaded-pot')).toHaveCount(1);
  const pressed = await tile.evaluate((el) => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return Math.hypot(m.a, m.b);
  });
  expect(pressed).toBeCloseTo(1.06, 2);
  const beforeRelease = await page.evaluate(
    () => JSON.parse(localStorage.getItem('kilnkeeper-save')!).state,
  );
  expect(beforeRelease.selected).toEqual([]);
  await page.screenshot({ path: 'evidence/' + info.project.name + '-touch-feedback.png' });
  await page.mouse.up();
  await expect(tile).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('pot-1').tap();
  await expect(page.getByTestId('fire')).toContainText('+9');
  await page.getByTestId('fire').tap();
  await expect(page.getByTestId('score')).toHaveText('9');
  await expect(page.getByTestId('heat')).toHaveText('4');
  await page.getByTestId('pot-2').tap();
  await page.getByTestId('pot-3').tap();
  await expect(page.getByTestId('fire')).toContainText('+10');
  await page
    .locator('.loaded-pot')
    .evaluateAll((nodes) =>
      Promise.all(
        nodes.flatMap((node) => node.getAnimations().map((animation) => animation.finished)),
      ),
    );
  await page.screenshot({
    path:
      'evidence/' + (info.project.name === 'chromium' ? 'gameplay' : 'webkit-gameplay') + '.png',
  });
  await page.getByTestId('fire').tap();
  await expect(page.getByTestId('result')).toBeVisible();
  const won = await page.evaluate(() => JSON.parse(localStorage.getItem('kilnkeeper-save')!));
  expect(won.state).toMatchObject({ status: 'won', score: 19, chain: 2, moves: 3, bonus: 6 });
  expect(won.marks[0]).toBe(3);
  expect(won.unlocked).toBe(1);
  await page.screenshot({ path: 'evidence/' + info.project.name + '-commission-complete.png' });
  await page.getByTestId('next-stage').tap();
  await expect(page.getByTestId('game-board')).toHaveAttribute('data-stage', '1');
  await page.reload();
  await page.getByTestId('continue').tap();
  await expect(page.getByTestId('game-board')).toHaveAttribute('data-stage', '1');
  expect(errors).toEqual([]);
});

test('one-renown near miss has a measured under-300ms retry', async ({ page }, info) => {
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  await pair(page, [0, 1, 2]);
  await pair(page, [3]);
  await page.getByTestId('stoke').tap();
  await pair(page, [4, 5]);
  await expect(page.getByTestId('result')).toBeVisible();
  await expect(page.locator('.near-miss')).toHaveText('1 renown short.');
  await page.screenshot({
    path:
      'evidence/' + (info.project.name === 'chromium' ? 'gameover' : 'webkit-gameover') + '.png',
  });
  await page.evaluate(() => {
    const win = window as unknown as { retryMs?: number };
    const button = document.querySelector<HTMLElement>('[data-testid="restart"]')!;
    button.addEventListener(
      'pointerdown',
      () => {
        const start = performance.now();
        const observer = new MutationObserver(() => {
          if (!document.querySelector('[data-testid="result"]')) {
            observer.disconnect();
            requestAnimationFrame(() => {
              win.retryMs = performance.now() - start;
            });
          }
        });
        observer.observe(document.querySelector('main')!, { childList: true, subtree: true });
      },
      { once: true },
    );
  });
  await page.getByTestId('restart').tap();
  await expect(page.getByTestId('game-board')).toHaveAttribute('data-turn', '0');
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { retryMs?: number }).retryMs))
    .toBeDefined();
  const retryMs = await page.evaluate(() => (window as unknown as { retryMs: number }).retryMs);
  expect(retryMs).toBeLessThan(300);
  await writeFile(
    'evidence/' + info.project.name + '-retry.json',
    JSON.stringify(
      {
        retryMs,
        viewport: [440, 956],
        touch: true,
        note: 'Pointerdown to first animation frame after the fresh board replaces the result; desktop emulation.',
      },
      null,
      2,
    ),
  );
  await expect(page.getByTestId('score')).toHaveText('0');
});

test('heat preview cancels without spending a move, and cracked firings are explicit', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  await page.getByTestId('pot-0').tap();
  await page.getByTestId('pot-1').tap();
  const before = await page.evaluate(
    () => JSON.parse(localStorage.getItem('kilnkeeper-save')!).state,
  );
  await page
    .getByTestId('stoke')
    .dispatchEvent('pointerdown', { pointerId: 8, pointerType: 'touch' });
  await expect(page.getByTestId('heat')).toHaveText('7');
  await expect(page.getByTestId('fire')).toContainText('Risk the firing');
  await page
    .getByTestId('stoke')
    .dispatchEvent('pointercancel', { pointerId: 8, pointerType: 'touch' });
  await expect(page.getByTestId('heat')).toHaveText('5');
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('kilnkeeper-save')!).state),
  ).toEqual(before);
  await page.getByTestId('stoke').tap();
  await page.getByTestId('fire').tap();
  await expect(page.getByTestId('score')).toHaveText('0');
  const after = await page.evaluate(
    () => JSON.parse(localStorage.getItem('kilnkeeper-save')!).state,
  );
  expect(after.cracked).toEqual([0, 1]);
  expect(after.chain).toBe(0);
});

test('all twelve commissions progress through real touch controls and preserve all maker marks', async ({
  page,
}) => {
  test.setTimeout(60000);
  const routes: (number[] | 'stoke' | 'vent')[][] = [
    [
      [0, 1],
      [2, 3],
    ],
    [
      [0, 1],
      [2, 3],
    ],
    [[0, 1, 2]],
    ['vent', 'vent', [0, 1], [2, 3], [4, 5]],
    ['stoke', [0, 1], 'stoke', [2, 3], 'stoke', [4, 5]],
    ['vent', [0, 1], [2, 3], [4, 5]],
    ['stoke', 'vent', [4, 5], [0, 1], [2, 3]],
    [[0, 1], 'stoke', [2, 3], 'stoke', [4, 5]],
    ['stoke', 'stoke', 'stoke', 'vent', [0, 1, 2], [3, 4], [5]],
    ['stoke', [0, 1], 'stoke', [2, 3], 'stoke', [4, 5]],
    ['vent', 'vent', [0, 1], [2, 3], [4, 5]],
    ['stoke', 'stoke', 'stoke', 'vent', [0, 1, 2], [3, 4], [5]],
  ];
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  for (const [index, route] of routes.entries()) {
    await expect(page.getByTestId('game-board')).toHaveAttribute('data-stage', String(index));
    for (const step of route) {
      if (Array.isArray(step)) await pair(page, step);
      else await page.getByTestId(step).tap();
    }
    await expect(page.getByTestId('result')).toBeVisible();
    const state = await page.evaluate(
      () => JSON.parse(localStorage.getItem('kilnkeeper-save')!).state,
    );
    expect(state.status).toBe('won');
    if (index < 11) await page.getByTestId('next-stage').tap();
  }
  await expect(page.getByRole('heading', { name: 'A kilnkeeper’s mark.' })).toBeVisible();
  const profile = await page.evaluate(() => JSON.parse(localStorage.getItem('kilnkeeper-save')!));
  expect(profile.marks).toEqual(Array(12).fill(3));
  expect(profile.unlocked).toBe(11);
  await page.getByRole('button', { name: 'Workshop door', exact: true }).tap();
  await page.getByRole('button', { name: /The collection/ }).tap();
  await expect(page.locator('.collection-count')).toContainText('36');
  expect(await page.locator('.commission-list button:disabled').count()).toBe(0);
});
