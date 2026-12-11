import { expect, test, type Page } from '@playwright/test';
import { fallback, start, type Save } from '../src/rules';
import { createBrineHost, restoreBrineHost } from '../src/sim/kernel';

const KEY = 'brine-brass-save';
const state = (page: Page) => page.evaluate(() =>
  (window as unknown as { __brine: { state: () => Save } }).__brine.state(),
);

for (const kind of ['legacy', 'checkpoint', 'corrupt', 'stale'] as const) {
  test(`${kind} save preserves progress and resumes through the kernel`, async ({ page }) => {
    const saved = fallback();
    saved.credits = 444;
    saved.unlocked = 3;
    saved.completed = [0, 1, 8, 9];
    saved.rigs = [0, 6];
    saved.loadout = [0, 6];
    saved.codex = [0, 4];
    saved.seen = true;
    saved.settings = { music: false, sfx: false, reducedMotion: true };
    saved.run = start(77, 3, saved.loadout);
    saved.run.catches = [{ species: 18, weight: 1, damaged: false }];
    delete (saved.run as Partial<typeof saved.run>).catchCombo;
    delete (saved.run as Partial<typeof saved.run>).bestCatchCombo;
    const expected = structuredClone(saved);
    if (kind === 'checkpoint') saved.kernel = restoreBrineHost(saved).save();
    if (kind === 'corrupt') saved.kernel = '{broken';
    if (kind === 'stale') saved.kernel = createBrineHost(11).save();

    await page.addInitScript(({ key, saved }) => {
      if (!sessionStorage.getItem('brine-kernel-fixture')) {
        localStorage.setItem(key, JSON.stringify(saved));
        sessionStorage.setItem('brine-kernel-fixture', '1');
      }
    }, { key: KEY, saved });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const time = new Date('2026-12-04T12:00:00Z');
    await page.clock.install({ time: new Date(time.getTime() - 5_000) });
    await page.clock.pauseAt(time);
    await page.goto('/');
    expect(await state(page)).toEqual(expected);
    await page.getByTestId('continue').tap();
    await page.getByTestId('game-board').press('ArrowLeft');
    await page.clock.runFor(600);
    await page.getByTestId('pause').tap();
    const played = await state(page);
    const model = restoreBrineHost(saved);
    model.dispatch({ type: 'STEER', payload: { position: 0.43, acknowledge: true } });
    for (let n = 0; n < played.run!.tick; n++) model.dispatch({ type: 'STEP', payload: { hold: false } });
    expect(played.run!.tick).toBeGreaterThan(0);
    expect(played).toEqual(model.getState().entities);
    const persisted = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!) as Save, KEY);
    expect(typeof persisted.kernel).toBe('string');
    expect(restoreBrineHost(persisted).getState().entities).toEqual(played);

    await page.reload();
    expect(await state(page)).toEqual(played);
    await page.getByTestId('continue').tap();
    await expect(page.getByTestId('game-board')).toBeVisible();
    expect(errors).toEqual([]);
  });
}
