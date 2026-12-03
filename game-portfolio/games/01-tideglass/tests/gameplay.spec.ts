import { test, expect } from '@playwright/test';
import { makeChart, turn } from '../src/game';
import { solveVisible } from './solver';
for (const level of [0, 12, 25, 36, 45, 57])
  test(`plays district ${Math.floor(level / 10) + 1} from visible constraints and saves midway`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      if (localStorage.getItem('redesign-fixture')) return;
      localStorage.setItem(
        'tideglass-save',
        JSON.stringify({
          version: 4,
          unlocked: 59,
          medals: Array(60).fill(0),
          records: Array(60).fill(0),
          current: null,
          settings: { music: false, sfx: false, reducedMotion: true },
          voyages: 0,
          touched: true,
        }),
      );
      localStorage.setItem('redesign-fixture', 'yes');
    });
    await page.goto('/');
    await page.locator('[data-action=atlas]').tap();
    await page.locator(`[data-district="${Math.floor(level / 10)}"]`).tap();
    await page.locator(`[data-level="${level}"]`).tap();
    await page.getByTestId('new-game').tap();
    if ([25, 57].includes(level))
      await page.screenshot({
        path: `evidence/${test.info().project.name}-chart-${level + 1}.png`,
        fullPage: true,
      });
    let chart = makeChart(level);
    const result = solveVisible(chart);
    expect(result.moves).not.toBeNull();
    for (const [n, i] of result.moves!.entries()) {
      if (chart.status !== 'playing') break;
      await page.locator(`[data-tile="${i}"]`).tap();
      chart = turn(chart, i);
      expect(
        (await page.evaluate(() => JSON.parse(localStorage.getItem('tideglass-save')!).current))
          .used,
        `move ${n} tile ${i}`,
      ).toBe(chart.used);
      if (n === Math.floor(result.moves!.length / 2) && chart.status === 'playing') {
        await page.reload();
        await page.getByTestId('continue').tap();
        const saved = await page.evaluate(
          () => JSON.parse(localStorage.getItem('tideglass-save')!).current,
        );
        expect(saved).toEqual(chart);
      }
    }
    await expect(page.getByRole('dialog')).toContainText('Beautifully connected');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tideglass-save')!));
    expect(saved.current.status).toBe('won');
    expect(saved.current).toEqual(chart);
    expect(saved.medals[level]).toBeGreaterThan(0);
  });
test('legacy medals and audio preferences survive the v4 migration', async ({ page }, info) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'tideglass-save',
      JSON.stringify({
        version: 3,
        unlocked: 5,
        medals: [3, 2, 1, ...Array(57).fill(0)],
        current: { version: 3 },
        settings: { music: false, sfx: true, reducedMotion: true },
        voyages: 8,
        tutorial: true,
      }),
    ),
  );
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tideglass-save')!));
  expect(saved.version).toBe(4);
  expect(saved.medals.slice(0, 3)).toEqual([3, 2, 1]);
  expect(saved.settings.music).toBe(false);
  expect(saved.current.level).toBe(5);
});

test('three opening charts form one uninterrupted voyage with persistent medals', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  for (let level = 0; level < 3; level++) {
    const moves = solveVisible(makeChart(level)).moves!;
    for (const i of moves) await page.locator(`[data-tile="${i}"]`).tap();
    await expect(page.getByRole('dialog')).toContainText('Beautifully connected');
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('tideglass-save')!));
    expect(save.unlocked).toBe(level + 1);
    expect(save.medals[level]).toBeGreaterThanOrEqual(2);
    await page.locator('[data-action=next]').tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem('tideglass-save')!).current.level),
    ).toBe(level + 1);
  }
  await page.reload();
  await page.getByTestId('continue').tap();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('tideglass-save')!).unlocked),
  ).toBe(3);
});
