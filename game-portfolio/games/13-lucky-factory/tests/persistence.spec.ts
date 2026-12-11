import { test, expect } from '@playwright/test';
import { skipDraft, spin, starter, type Factory } from '../src/factory';
import { createSimulation, restoreSimulation } from '../src/sim/kernel';

const stored = (page: import('@playwright/test').Page) =>
  page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('lucky-factory')!) as {
        run: Factory;
        checkpoint: string;
        settings: object;
        wins: number;
        mastery: number[];
      },
  );

for (const kind of ['missing', 'corrupt', 'mismatched'] as const) {
  test(`version-3 run and profile survive a ${kind} kernel checkpoint`, async ({
    page,
  }) => {
    const legacy = starter(2, 9001, 7, 'daily');
    for (let i = 0; i < 2; i++) {
      skipDraft(legacy);
      spin(legacy);
    }
    delete legacy.rngState;
    const settings = { music: false, sfx: false, reducedMotion: true };
    const save = {
      v: 3,
      run: legacy,
      settings,
      tutorial: true,
      wins: 3,
      losses: 2,
      best: 7,
      recorded: false,
      mastery: [0, 0, 3, 0, 0, 0],
      checkpoint:
        kind === 'missing'
          ? undefined
          : kind === 'corrupt'
            ? '{broken'
            : createSimulation(55).save(),
    };
    await page.addInitScript(
      (value) => localStorage.setItem('lucky-factory', JSON.stringify(value)),
      save,
    );
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await page.getByTestId('continue').click();
    await expect(page.getByTestId('game-board')).toBeVisible();

    const expected = restoreSimulation(legacy);
    expected.dispatch({ type: 'SKIP_DRAFT', payload: {} });
    const resolution = expected.dispatch({ type: 'SPIN', payload: {} });
    await page.locator('[data-skip=part]').click();
    await page.getByTestId('spin').tap();
    const actual = await stored(page);
    expect((actual as unknown as { receipt: unknown }).receipt).toEqual(
      resolution.events.find((e) => e.type === 'SPUN')!.data,
    );
    expect(actual.run).toEqual(expected.getState().entities);
    expect(actual.settings).toEqual(settings);
    expect(actual.wins).toBe(3);
    expect(actual.mastery).toEqual(save.mastery);
    expect(restoreSimulation(actual.run, actual.checkpoint).getState()).toEqual(
      expected.getState(),
    );
    expect(errors).toEqual([]);
  });
}

test('reload continues the saved random stream and retry restores the opening', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByTestId('seed').fill('77');
  await page.getByTestId('new-game').click();
  const opening = (await stored(page)).run;
  await page.locator('[data-draft]').first().tap();
  await page.getByTestId('spin').tap();
  const saved = await stored(page);
  const expected = restoreSimulation(saved.run, saved.checkpoint);
  expected.dispatch({ type: 'SKIP_DRAFT', payload: {} });
  expected.dispatch({ type: 'SPIN', payload: {} });

  await page.reload();
  await page.getByTestId('continue').click();
  await page.locator('[data-skip=part]').tap();
  await page.getByTestId('spin').tap();
  const resumed = await stored(page);
  expect(resumed.run).toEqual(expected.getState().entities);
  expect(restoreSimulation(resumed.run, resumed.checkpoint).getState()).toEqual(
    expected.getState(),
  );
  await page.getByTestId('pause').click();
  await page.getByTestId('restart').click();
  expect((await stored(page)).run).toEqual(opening);
});
