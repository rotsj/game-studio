import { test, expect, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { remaining, solve, type Weave } from '../src/rules';
const read = (page: Page): Promise<Weave> => page.evaluate(() => JSON.parse(localStorage.getItem('wordweft-save')!).weave);
async function snapshot(page: Page, name: string, browser: string) {
  if (browser !== 'chromium') return;
  await mkdir('screenshots', { recursive: true });
  await page.evaluate(async () => {
    window.scrollTo(0, 0);
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.screenshot({ path: `screenshots/${name}.png`, fullPage: true });
}
async function hierarchy(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (const target of await page.locator('button:visible:not(:disabled)').all()) {
    const box = (await target.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  const board = (await page.getByTestId('game-board').boundingBox())!;
  const tray = (await page.locator('.letter-tray').boundingBox())!;
  expect(board.y + board.height).toBeLessThan(tray.y);
  const tools = (await page.locator('.tools').boundingBox())!;
  expect(tools.y + tools.height).toBeLessThanOrEqual(956);
}
test('mobile textile journey: visual first move, preview, chain, near miss and instant retry', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await snapshot(page, '01-title', info.project.name);
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.getByTestId('tutorial-start')).toHaveCount(0);
  await expect(page.locator('.ghost-hand')).toBeVisible();
  await expect(page.locator('.first-target .ghost-letter')).toBeVisible();
  await hierarchy(page);
  await snapshot(page, '02-onboarding', info.project.name);
  let w = await read(page);
  const first = w.selected;
  const guided = page.locator('[data-guided="true"]');
  await guided.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', bubbles: true });
  await expect(page.locator('.ghost-hand')).toHaveCount(0);
  await expect(page.locator('.preview-letter')).toHaveText(w.puzzle.answer[first]);
  expect((await read(page)).board[first]).toBe('');
  await guided.dispatchEvent('pointercancel', { pointerId: 7, pointerType: 'touch', bubbles: true });
  await expect(page.locator('.preview-letter')).toHaveCount(0);
  await guided.tap();
  expect((await read(page)).board[first]).toBe(w.puzzle.answer[first]);
  await expect(page.locator('.first-letter')).toHaveCount(0);
  w = await read(page);
  const solution = solve(w.puzzle, w.board, 1).solutions[0];
  let captured = false;
  const empty = w.board.flatMap((c, i) => c ? [] : [i]);
  for (const i of empty.slice(0, -1)) {
    await page.locator(`[data-cell="${i}"]`).tap();
    await page.locator(`[data-letter="${solution[i]}"]`).tap();
    const state = await read(page);
    if (state.combo >= 2 && !captured) {
      await snapshot(page, '03-gameplay', info.project.name);
      captured = true;
    }
  }
  expect(captured).toBe(true);
  w = await read(page);
  expect(w.bestCombo).toBeGreaterThanOrEqual(2);
  expect(w.score).toBeGreaterThan(0);
  expect(w.board.filter(c => !c)).toHaveLength(1);
  const moves = remaining(w);
  for (let i = 0; i < moves; i++) await page.getByTestId('check').tap();
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'lost');
  await expect(page.locator('.result-deck')).toHaveText('1 letter from a finished weave.');
  await snapshot(page, '04-gameover', info.project.name);
  await page.getByTestId('retry').evaluate(button => {
    button.addEventListener('pointerup', () => {
      const start = performance.now();
      const observer = new MutationObserver(() => {
        if (document.querySelector('[data-testid="game-board"]')) {
          document.documentElement.dataset.retryMs = String(performance.now() - start);
          observer.disconnect();
        }
      });
      observer.observe(document.querySelector('main')!, { childList: true, subtree: true });
    }, { once: true });
  });
  await page.getByTestId('retry').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  const retryMs = Number(await page.locator('html').getAttribute('data-retry-ms'));
  expect(retryMs).toBeLessThan(300);
  await writeFile(`evidence/overhaul-${info.project.name}.json`, JSON.stringify({ viewport: [440, 956], touch: true, retryMs, bestCombo: w.bestCombo, score: w.score, screenshotCount: 4, minimumTouchTarget: 44 }, null, 2));
  expect((await read(page)).moves).toBe(0);
  expect((await read(page)).puzzle).toEqual(w.puzzle);
  await hierarchy(page);
  expect(errors).toEqual([]);
});
test('stage completion awards spare thread and advances into a different modifier', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  const w = await read(page), solution = solve(w.puzzle, undefined, 1).solutions[0];
  for (let i = 0; i < w.board.length; i++) if (!w.board[i]) {
    await page.locator(`[data-cell="${i}"]`).tap();
    await page.locator(`[data-letter="${solution[i]}"]`).tap();
  }
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'won');
  expect((await read(page)).bonus).toBeGreaterThan(0);
  await page.getByTestId('next-stage').tap();
  expect((await read(page)).puzzle.id).toBe(1);
  await expect(page.locator('.play-heading')).toContainText('Tight Warp');
  await page.reload();
  await page.getByTestId('continue').tap();
  expect((await read(page)).puzzle.id).toBe(1);
});
test('theme uses the exact LUT and specified tile geometry', async ({ page }) => {
  const allowed = new Set(['#f5efe4', '#e8dfd0', '#1e2433', '#c85a32', '#2b7a78', '#c9bda8']);
  for (const file of ['src/style.css', 'src/art.ts', 'src/main.ts', 'src/platform.ts', 'public/icon.svg']) {
    const colors = readFileSync(file, 'utf8').match(/#[0-9a-f]{6}\b/gi) ?? [];
    expect(colors.filter(color => !allowed.has(color.toLowerCase())), file).toEqual([]);
  }
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  const geometry = await page.locator('.letter-cell.selected').evaluate(el => {
    const css = getComputedStyle(el);
    return { radius: css.borderRadius, border: css.borderTopWidth, shadow: css.boxShadow, font: getComputedStyle(el.querySelector('.cell-letter')!).fontFamily };
  });
  expect(geometry.radius).toBe('6px');
  expect(Number.parseFloat(geometry.border)).toBeGreaterThanOrEqual(1);
  expect(geometry.shadow).toBe('rgb(201, 189, 168) 0px 2px 0px 0px');
  expect(geometry.font).toContain('Georgia');
});
