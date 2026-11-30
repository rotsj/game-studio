import { test, expect } from '@playwright/test';
import { makeChart, turn, release } from '../src/game';
import { solveVisible } from './solver';
for (const level of [0, 12, 25, 36, 45, 57])
  test(`plays district ${Math.floor(level / 10) + 1} from visible constraints, saves midway, and completes`, async ({
    page,
  }, info) => {
    await page.addInitScript((level) => {
      if (!localStorage.getItem('redesign-fixture')) {
        localStorage.setItem(
          'tideglass-save',
          JSON.stringify({
            version: 3,
            unlocked: 59,
            medals: Array(60).fill(0),
            current: null,
            settings: { music: false, sfx: false, reducedMotion: true },
            voyages: 0,
            tutorial: true,
          }),
        );
        localStorage.setItem('redesign-fixture', 'yes');
      }
    }, level);
    await page.goto('/');
    await page.locator(`[data-district="${Math.floor(level / 10)}"]`).tap();
    await page.locator(`[data-level="${level}"]`).tap();
    await page.getByTestId('new-game').tap();
    let chart = makeChart(level);
    const result = solveVisible(chart);
    expect(result.moves).not.toBeNull();
    await page.screenshot({
      path: `evidence/${info.project.name}-district-${Math.floor(level / 10) + 1}.png`,
      fullPage: true,
    });
    for (const [n, i] of result.moves!.entries()) {
      await page.locator(`[data-tile="${i}"]`).tap();
      chart = turn(chart, i);
      if (n === Math.floor(result.moves!.length / 2)) {
        await page.reload();
        await page.getByTestId('continue').tap();
        const saved = await page.evaluate(
          () => JSON.parse(localStorage.getItem('tideglass-save')!).current,
        );
        expect(saved.tiles).toEqual(chart.tiles);
      }
    }
    await page.locator('[data-action=release]').tap();
    await expect(page.getByRole('dialog')).toContainText('Water for everyone');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tideglass-save')!));
    expect(saved.current.status).toBe('won');
    expect(saved.current).toEqual(release(chart));
    await page.screenshot({
      path: `evidence/${info.project.name}-district-${Math.floor(level / 10) + 1}-won.png`,
      fullPage: true,
    });
  });
test('three failed tides end a run; old records and settings survive migration', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'tideglass-save',
      JSON.stringify({
        version: 2,
        unlocked: 5,
        medals: [3, 2, 1, ...Array(21).fill(0)],
        current: { version: 2 },
        settings: { music: false, sfx: true, reducedMotion: true },
        voyages: 8,
        tutorial: true,
      }),
    ),
  );
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  await page.locator('[data-action=lesson]').tap();
  await page.getByTestId('tutorial-start').tap();
  for (let i = 0; i < 3; i++) await page.locator('[data-action=release]').tap();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tideglass-save')!));
  expect(saved.current.status).toBe('lost');
  expect(saved.medals.slice(0, 3)).toEqual([3, 2, 1]);
  expect(saved.settings.music).toBe(false);
});
