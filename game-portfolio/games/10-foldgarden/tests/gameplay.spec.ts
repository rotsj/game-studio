import { test, expect } from '@playwright/test';
import { createGarden, turnGarden, liftGarden, releaseSeed } from '../src/game';
import { solveVisible } from './solver';
for (const level of [0, 10, 19, 27, 35, 46])
  test(`chapter ${Math.floor(level / 8) + 1}: solves visible geometry using touch controls`, async ({
    page,
  }, info) => {
    test.setTimeout(120000);
    await page.addInitScript(() => {
      if (!localStorage.getItem('redesign-fixture')) {
        localStorage.setItem(
          'foldgarden-save',
          JSON.stringify({
            version: 3,
            unlocked: 47,
            medals: Array(48).fill(0),
            garden: null,
            settings: { music: false, sfx: false, reducedMotion: true },
            lowQuality: true,
            tutorial: true,
            remixes: 0,
          }),
        );
        localStorage.setItem('redesign-fixture', 'yes');
      }
    });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.locator(`[data-chapter="${Math.floor(level / 8)}"]`).tap();
    await page.locator(`[data-level="${level}"]`).tap();
    await page.getByTestId('new-game').tap();
    await expect(page.locator('canvas[data-ready=true]')).toBeVisible();
    let garden = createGarden(level);
    const answer = solveVisible(garden);
    expect(answer.moves).not.toBeNull();
    await page.screenshot({
      path: `evidence/${info.project.name}-chapter-${Math.floor(level / 8) + 1}.png`,
      fullPage: true,
    });
    for (const [n, move] of answer.moves!.entries()) {
      await page.locator(`[data-terrace="${move.tile}"]`).first().tap();
      await page.locator(`[data-action="${move.kind}"]`).tap();
      garden = move.kind === 'turn' ? turnGarden(garden, move.tile) : liftGarden(garden, move.tile);
      if (n === Math.floor(answer.moves!.length / 2)) {
        await page.reload();
        await page.getByTestId('continue').tap();
        const saved = await page.evaluate(
          () => JSON.parse(localStorage.getItem('foldgarden-save')!).garden,
        );
        expect(saved.directions).toEqual(garden.directions);
        expect(saved.heights).toEqual(garden.heights);
      }
    }
    await page.locator('[data-action=release]').tap();
    await expect(page.getByRole('dialog')).toContainText('The garden');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('foldgarden-save')!));
    expect(saved.garden).toEqual(releaseSeed(garden));
    expect(saved.garden.status).toBe('won');
    expect(errors).toEqual([]);
    await page.screenshot({
      path: `evidence/${info.project.name}-chapter-${Math.floor(level / 8) + 1}-won.png`,
      fullPage: true,
    });
  });
test('old settings and seals survive the new chapter migration', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'foldgarden-save',
      JSON.stringify({
        version: 2,
        unlocked: 5,
        medals: [3, 2, 1, ...Array(15).fill(0)],
        garden: { level: 2 },
        settings: { music: false, sfx: true, reducedMotion: true },
        lowQuality: true,
        tutorial: true,
      }),
    ),
  );
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  await page.locator('[data-action=lesson]').tap();
  await page.getByTestId('tutorial-start').tap();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('foldgarden-save')!));
  expect(saved.version).toBe(3);
  expect(saved.medals.slice(0, 3)).toEqual([3, 2, 1]);
  expect(saved.settings.music).toBe(false);
  expect(saved.lowQuality).toBe(true);
});
