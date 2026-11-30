import { test, expect } from '@playwright/test';
import { type Run, ENCOUNTERS } from '../src/rules';
import { chooseAction } from './policy';
for (const [style, volumes] of [
  [0, 2],
  [1, 1],
  [2, 2],
])
  test(`folio ${style + 1} completes a full volume with four distinct guardians`, async ({
    page,
  }, info) => {
    test.setTimeout(120000);
    await page.addInitScript((volumes) => {
      if (!localStorage.getItem('redesign-fixture')) {
        localStorage.setItem(
          'bramble-atlas-profile',
          JSON.stringify({
            version: 4,
            run: null,
            settings: { music: false, sfx: false, reducedMotion: true },
            wins: 0,
            best: 0,
            volumes,
          }),
        );
        localStorage.setItem('redesign-fixture', 'yes');
      }
    }, volumes);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.locator('.style-choice button').nth(style).tap();
    await page.getByTestId('new-game').tap();
    await page.locator('[data-action=lesson]').tap();
    await page.getByTestId('tutorial-start').tap();
    const seen = new Set<number>();
    for (let n = 0; n < 1500; n++) {
      const r: Run = await page.evaluate(
        () => JSON.parse(localStorage.getItem('bramble-atlas-profile')!).run,
      );
      if (['won', 'lost'].includes(r.phase)) break;
      if ([0, 5, 11].includes(r.encounter) && r.phase === 'battle' && !seen.has(r.encounter)) {
        seen.add(r.encounter);
        await page.screenshot({
          path: `evidence/${info.project.name}-folio-${style + 1}-encounter-${r.encounter + 1}.png`,
          fullPage: true,
        });
      }
      const a = chooseAction(r);
      if (a.kind === 'play') await page.locator(`[data-card="${a.id}"]`).first().tap();
      else if (a.kind === 'reward') await page.locator(`[data-reward="${a.id}"]`).tap();
      else if (a.kind === 'route')
        await page
          .getByRole('button', { name: a.id === 'ridge' ? /Over the ridge/ : /Under the canopy/ })
          .tap();
      else await page.locator('[data-action=end-turn]').tap();
    }
    const r = await page.evaluate(
      () => JSON.parse(localStorage.getItem('bramble-atlas-profile')!).run,
    );
    expect(r.phase).toBe('won');
    expect(r.specimens).toBe(ENCOUNTERS);
    expect(errors).toEqual([]);
    expect([...seen]).toEqual([0, 5, 11]);
    await page.screenshot({
      path: `evidence/${info.project.name}-folio-${style + 1}-won.png`,
      fullPage: true,
    });
  });
test('inaction ends an expedition and invalid saved cards recover safely', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'bramble-atlas-profile',
      JSON.stringify({
        version: 4,
        run: { hand: ['fake'], phase: 'battle' },
        settings: { music: false, sfx: false, reducedMotion: true },
        wins: 0,
        best: 0,
        volumes: 0,
      }),
    ),
  );
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  await page.locator('[data-action=lesson]').tap();
  await page.getByTestId('tutorial-start').tap();
  for (let n = 0; n < 20; n++) {
    if (await page.getByTestId('restart').isVisible()) break;
    await page.locator('[data-action=end-turn]').tap();
  }
  await expect(page.getByTestId('restart')).toBeVisible();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('bramble-atlas-profile')!).run.phase),
  ).toBe('lost');
});
