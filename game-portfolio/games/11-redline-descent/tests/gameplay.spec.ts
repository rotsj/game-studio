import { expect, test, type Page } from '@playwright/test';
import { legalFinalShot, legalReplay } from '../src/game';

const key = 'redline-descent-save';
async function enter(page: Page) {
  await page.goto('/');
  await page.getByTestId('new-game').click();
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
    .poll(() =>
      page.locator('canvas').evaluate((c) => {
        const canvas = c as HTMLCanvasElement;
        return (
          canvas.width ===
          Math.round(canvas.getBoundingClientRect().width * Math.min(devicePixelRatio || 1, 2))
        );
      }),
    )
    .toBe(true);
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
  await expect(page.getByTestId('game-board')).toBeVisible();
  expect((await saved(page)).run.seed).toBe(
    Number(new Date().toISOString().slice(0, 10).replaceAll('-', '')),
  );
  await page.goto('/');
  await page.getByTestId('endless').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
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
  await expect(page.getByRole('heading', { name: /REDLINE\s*REACHED\./ })).toBeVisible();
  expect((await saved(page)).run.status).toBe('won');
  await page.getByTestId('restart').click();
  expect((await saved(page)).run.status).toBe('play');
});

test('the opening shot and first shelf bank are identical at both motion settings', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-03T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-03T12:00:01Z'));
  const outcomes = [];
  for (const reducedMotion of [false, true]) {
    await page.goto('/');
    await page.getByTestId('settings').tap();
    await page.getByTestId('reducedMotion').setChecked(reducedMotion);
    await page.getByTestId('back').tap();
    await page.getByTestId('new-game').tap();
    await page.keyboard.press('Space');
    expect((await saved(page)).run.kills).toBe(1);
    for (let i = 0; i < 30 && !(await saved(page)).run.landings; i++) await page.clock.runFor(120);
    const r = (await saved(page)).run;
    expect(r.landings).toBe(1);
    expect(r.ammo).toBe(7);
    outcomes.push([r.hp, r.ammo, r.gems, r.kills, r.lastBank, r.combo, r.cargo, r.y]);
    await page.getByTestId('pause').tap();
  }
  expect(outcomes[0]).toEqual(outcomes[1]);
});
test('daily and endless restore an in-flight keyboard action through pause, reload and continue', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-03T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-03T12:00:01Z'));
  for (const mode of ['daily', 'endless']) {
    await page.goto('/');
    await page.locator('[data-action=' + mode + ']').tap();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowRight');
    await page.getByTestId('pause').tap();
    const old = (await saved(page)).run;
    await page.reload();
    await page.getByTestId('continue').tap();
    expect((await saved(page)).run).toEqual(old);
    await page.keyboard.press('Space');
    const next = (await saved(page)).run;
    expect(next.shots).toBe(old.shots + 1);
    expect(next.mode).toBe(mode);
    expect(next.seed).toBe(old.seed);
    await page.getByTestId('pause').tap();
  }
});
