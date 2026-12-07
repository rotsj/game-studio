import { test, expect } from '@playwright/test';
import { act, fresh, select } from '../src/sim/rules';
import { validSimulationSave } from '../src/sim';

for (const kernel of [undefined, '{damaged checkpoint']) {
  test(`${kernel === undefined ? 'legacy save' : 'damaged checkpoint'} retains the active commission and collection`, async ({
    page,
  }) => {
    const state = select(act(select(select(fresh(), 0), 1), 'fire'), 2);
    const profile = {
      version: 5,
      state,
      kernel,
      started: true,
      unlocked: 4,
      marks: [3, 3, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0],
      settings: { music: false, sfx: false, reducedMotion: true },
    };
    // Install the historical profile before boot, once per browser context.
    await page.addInitScript((value) => {
      if (!sessionStorage.getItem('legacy-fixture')) {
        localStorage.setItem('kilnkeeper-save', JSON.stringify(value));
        sessionStorage.setItem('legacy-fixture', '1');
      }
    }, profile);
    await page.goto('/');
    await page.getByTestId('continue').tap();
    await expect(page.getByTestId('score')).toHaveText('9');
    await expect(page.getByTestId('pot-2')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('pot-3').tap();
    await page.reload();
    await page.getByTestId('continue').tap();
    await expect(page.getByTestId('score')).toHaveText('9');
    await expect(page.getByTestId('pot-2')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('pot-3')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('fire').tap();
    await expect(page.getByTestId('result')).toBeVisible();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kilnkeeper-save')!));
    expect(saved.state).toMatchObject({ status: 'won', score: 19, bonus: 6 });
    expect(saved.marks).toEqual(profile.marks);
    expect(saved.unlocked).toBe(4);
    expect(saved.settings).toEqual(profile.settings);
    expect(validSimulationSave(saved.kernel, saved.state)).toBe(true);
  });
}
