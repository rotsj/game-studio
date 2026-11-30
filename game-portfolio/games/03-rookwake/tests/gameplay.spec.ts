import { test, expect } from '@playwright/test';
import { start, missionFor, type State } from '../src/rules';
import { solve } from './solver';
for (const mission of [0, 1, 2, 14, 22, 29])
  test(`operation ${mission + 1}: completes ${missionFor(mission).objective} with tactical touch input`, async ({
    page,
  }, info) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('redesign-fixture')) {
        localStorage.setItem(
          'rookwake-save',
          JSON.stringify({
            version: 4,
            state: null,
            settings: { music: false, sfx: false, reducedMotion: true },
            unlocked: 29,
            medals: Array(30).fill(0),
            tutorial: true,
          }),
        );
        localStorage.setItem('redesign-fixture', 'yes');
      }
    });
    await page.goto('/');
    await page.locator(`[data-mission="${mission}"]`).tap();
    await page.getByTestId('new-game').tap();
    await expect(page.locator('#phaser canvas')).toBeVisible();
    const result = solve(start(mission));
    expect(result).not.toBeNull();
    await page.screenshot({
      path: `evidence/${info.project.name}-operation-${mission + 1}.png`,
      fullPage: true,
    });
    let turns = 0;
    for (const a of result!.actions) {
      if (typeof a === 'string') await page.locator(`[data-action="${a}"]`).tap();
      else {
        const b = (await page.locator('#phaser canvas').boundingBox())!;
        await page.touchscreen.tap(
          b.x + ((51 + a.x * 64) * b.width) / 360,
          b.y + ((51 + a.y * 64) * b.height) / 424,
        );
      }
      turns++;
      await expect
        .poll(() =>
          page.evaluate(() => JSON.parse(localStorage.getItem('rookwake-save')!).state.turn),
        )
        .toBe(turns);
    }
    const saved: State = await page.evaluate(
      () => JSON.parse(localStorage.getItem('rookwake-save')!).state,
    );
    expect(saved).toEqual(result!.state);
    await expect(page.getByRole('dialog')).toContainText('OPERATION COMPLETE');
    if (mission < 29) await expect(page.locator('[data-action=next]')).toBeVisible();
    await page.screenshot({
      path: `evidence/${info.project.name}-operation-${mission + 1}-won.png`,
      fullPage: true,
    });
  });
test('scout loadout trades shield reserve for reach and survives save reload', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-loadout=scout]').tap();
  await page.getByTestId('new-game').tap();
  await page.locator('[data-action=lesson]').tap();
  await page.getByTestId('tutorial-start').tap();
  await page.reload();
  await page.getByTestId('continue').tap();
  const s = await page.evaluate(() => JSON.parse(localStorage.getItem('rookwake-save')!).state);
  expect(s.loadout).toBe('scout');
  expect(s.flares).toBe(1);
});
