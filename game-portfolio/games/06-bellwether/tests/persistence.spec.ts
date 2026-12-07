import { expect, test, type Page } from '@playwright/test';
import { createRun, restoreBellwetherHost, songFor } from '../src/game';

const readSave = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('bellwether-save')!));
test.use({ actionTimeout: 8000 });

test('daily checkpoint survives reload and resumes the same performance', async ({ page }) => {
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
  await page.locator('[data-action="daily"]').click();
  await page.clock.runFor(500);
  await page.getByTestId('pause').click();
  const saved = await readSave(page);
  expect(saved.run.daily).toBeDefined();
  const original = restoreBellwetherHost(saved.run, saved.engine).getState();
  expect(original.tick).toBeGreaterThan(1);

  await page.reload();
  await page.getByTestId('continue').click();
  await expect(page.locator('.song-name')).toHaveText(songFor(saved.run).name);
  await page.getByTestId('resume').click();
  await page.clock.runFor(250);
  await page.getByTestId('pause').click();
  const resumed = await readSave(page);
  const state = restoreBellwetherHost(resumed.run, resumed.engine).getState();
  expect(state.tick).toBeGreaterThan(original.tick);
  expect(state.flags.rngState).toBe(original.flags.rngState);
  expect(resumed.run.daily).toEqual(saved.run.daily);
  expect(resumed.run.time).toBeGreaterThan(saved.run.time);
});

test('an existing version-4 daily keeps its phrase and progress when checkpointed', async ({ page }) => {
  const legacy = createRun(4, false, 20261203);
  delete legacy.daily;
  legacy.time = 0.4;
  legacy.score = 105;
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.addInitScript((run) => localStorage.setItem('bellwether-save', JSON.stringify({
    version: 4, unlocked: 4, medals: Array(30).fill(0), best: Array(30).fill(0), run,
    settings: { music: true, sfx: true, reducedMotion: false },
    offset: 0.1, tutorial: true, performances: 7,
  })), legacy);
  await page.goto('/');
  await page.getByTestId('continue').click();
  await expect(page.locator('.song-name')).toHaveText(songFor(legacy).name);
  await expect(page.locator('#score')).toHaveText('105');
  await page.getByTestId('resume').click();
  await page.clock.runFor(250);
  await page.getByTestId('pause').click();
  const saved = await readSave(page);
  expect(saved.engine).toEqual(expect.any(String));
  expect(saved.run.daily).toBeUndefined();
  expect(saved.run.time).toBeGreaterThan(legacy.time);
  expect(saved.run.score).toBe(105);
  expect(saved.offset).toBe(0.1);
  expect(saved.performances).toBe(7);
  expect(restoreBellwetherHost(saved.run, saved.engine).getState().entities).toEqual(saved.run);
});
