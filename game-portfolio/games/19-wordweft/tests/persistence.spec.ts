import { expect, test } from '@playwright/test';
import { createWordweftHost, saveWordweftProgress } from '../src/sim/kernel';

const read = (page: import('@playwright/test').Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('wordweft-save')!));

function shell(progress: ReturnType<typeof saveWordweftProgress>) {
  return {
    ...progress,
    settings: { music: false, sfx: false, reducedMotion: true },
  };
}

test('restores an exact kernel checkpoint and keeps the saved weave layout through retry', async ({ page }) => {
  // Compare identical game ticks across reloads. A real STEP during actionability
  // checks legitimately changes the checkpoint even with a perfectly restored board.
  await page.clock.install({ time: new Date('2026-01-03T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-03T12:00:10Z'));
  const host = createWordweftHost(8101);
  host.dispatch({ type: 'START', payload: { mode: 'remix', id: 0, seed: 8101 } });
  const initial = host.getState().entities.weave!;
  const cell = initial.selected;
  host.dispatch({ type: 'PUT', payload: { letter: initial.puzzle.answer[cell] } });
  const seeded = shell(saveWordweftProgress(host));

  await page.addInitScript((value) => {
    // The fixture is installed before application boot; sessionStorage prevents
    // a reload from overwriting the intentionally paused checkpoint.
    if (!sessionStorage.getItem('wordweft-kernel-fixture')) {
      localStorage.setItem('wordweft-save', JSON.stringify(value));
      sessionStorage.setItem('wordweft-kernel-fixture', '1');
    }
  }, seeded);
  await page.goto('/');
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await page.getByTestId('pause').click();
  const before = await read(page);
  expect(before.kernel).toBe(seeded.kernel);
  expect(before.weave.board).toEqual(seeded.weave.board);
  expect(before.weave.puzzle).toEqual(seeded.weave.puzzle);

  await page.reload();
  await page.getByTestId('continue').click();
  await page.getByTestId('pause').click();
  const after = await read(page);
  expect(after.kernel).toBe(before.kernel);
  expect(after.weave).toEqual(before.weave);

  await page.getByTestId('restart').click();
  const retried = await read(page);
  expect(retried.weave.puzzle).toEqual(before.weave.puzzle);
  expect(retried.weave.board).not.toEqual(before.weave.board);
  expect(retried.weave.moves).toBe(0);
});

test('falls back to valid legacy progress when a sibling kernel checkpoint is corrupt', async ({ page }) => {
  const host = createWordweftHost(8201);
  host.dispatch({ type: 'START', payload: { mode: 'campaign', id: 7, seed: 0 } });
  const legacy = shell(saveWordweftProgress(host));
  legacy.kernel = '{broken checkpoint';
  await page.addInitScript((value) => {
    localStorage.setItem('wordweft-save', JSON.stringify(value));
  }, legacy);
  await page.goto('/');
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await page.getByTestId('pause').click();
  const restored = await read(page);
  expect(restored.weave.puzzle).toEqual(legacy.weave.puzzle);
  expect(restored.weave.moves).toBe(legacy.weave.moves);
  const restoredHost = createWordweftHost();
  expect(restoredHost.load(restored.kernel).entities.weave).toEqual(restored.weave);
  expect(restored.settings).toEqual(legacy.settings);
});
