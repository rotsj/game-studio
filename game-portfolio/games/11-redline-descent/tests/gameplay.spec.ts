import { expect, test, type Page } from '@playwright/test';
import { legalFinalShot, legalReplay } from '../src/game';

const key = 'redline-descent-save';
async function enter(page: Page) {
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.locator('[data-action="lesson"]').click();
  await page.getByTestId('tutorial-start').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
}
const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('redline-descent-save')!));
async function installLegalReplay(page: Page, room: number) {
  const run = legalReplay(1, room);
  expect(run.status).toBe('play');
  expect(run.room).toBeGreaterThanOrEqual(room);
  await page.goto('/');
  await page.evaluate(
    ({ key, run }) =>
      localStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          run,
          best: run.room,
          settings: { music: false, sfx: false, reducedMotion: false },
          suit: run.suit,
        }),
      ),
    { key, run },
  );
  await page.reload();
  await page.getByTestId('continue').click();
}

test('touch hold, brake, and saved early-room state are actual gameplay inputs', async ({
  page,
}, info) => {
  await enter(page);
  await expect
    .poll(() => page.locator('canvas').evaluate((c) => (c as HTMLCanvasElement).width))
    .toBe(720);
  await page.locator('[data-action="left"]').dispatchEvent('pointerdown', { pointerType: 'touch' });
  await page.waitForTimeout(720);
  await page.locator('[data-action="left"]').dispatchEvent('pointerup', { pointerType: 'touch' });
  await page.locator('[data-action="shoot"]').click();
  await page.waitForTimeout(300);
  const run = await saved(page);
  expect(run.run.room).toBe(0);
  expect(run.run.shots).toBeGreaterThan(0);
  expect(run.run.x).not.toBe(50);
  await page.screenshot({ path: `evidence/${info.project.name}-early-touch.png`, fullPage: true });
});
test('legal model-derived campaign history renders real mid-biome and final guardian UI', async ({
  page,
}, info) => {
  for (const room of [12, 29]) {
    await installLegalReplay(page, room);
    const run = await saved(page);
    expect(run.run.room).toBeGreaterThanOrEqual(room);
    await expect(page.getByText(`SECTOR ${run.run.room + 1}/30`)).toBeVisible();
    await page.locator('[data-action="shoot"]').click();
    await page.screenshot({
      path: `evidence/${info.project.name}-${room === 29 ? 'final-boss' : 'mid-biome'}.png`,
      fullPage: true,
    });
  }
});
test('daily and bounded endless start through the visible flows', async ({ page }) => {
  await page.goto('/');
  await page.getByText('DAILY SHAFT').click();
  await page.locator('[data-action="lesson"]').click();
  await page.getByTestId('tutorial-start').click();
  expect((await saved(page)).run.seed).toBe(
    Number(new Date().toISOString().slice(0, 10).replaceAll('-', '')),
  );
  await page.goto('/');
  await page.getByTestId('endless').click();
  await page.locator('[data-action="lesson"]').click();
  await page.getByTestId('tutorial-start').click();
  expect((await saved(page)).run.mode).toBe('endless');
});
test('an earned final-shot replay is won by the visible brake/fire control and persists terminal status', async ({
  page,
}) => {
  const run = legalFinalShot();
  expect(run.room).toBe(29);
  await page.goto('/');
  await page.evaluate(
    ({ key, run }) =>
      localStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          run,
          best: 29,
          settings: { music: false, sfx: false, reducedMotion: false },
          suit: run.suit,
        }),
      ),
    { key, run },
  );
  await page.reload();
  await page.getByTestId('continue').click();
  await page.locator('[data-action="shoot"]').click();
  await expect(page.getByText('REDLINE REACHED.', { exact: true })).toBeVisible();
  expect((await saved(page)).run.status).toBe('won');
  await page.getByTestId('restart').click();
  await page.locator('[data-action="lesson"]').click();
  await page.getByTestId('tutorial-start').click();
  expect((await saved(page)).run.status).toBe('play');
});
