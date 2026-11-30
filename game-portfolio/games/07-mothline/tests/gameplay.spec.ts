import { test, expect } from '@playwright/test';
import { type Garden, routeFor } from '../src/rules';
import { bestBuild } from './policies';
for (const room of [0, 5, 10, 17, 19])
  test(`garden ${room + 1}: adapts tower placement and branches to ${routeFor(room)}`, async ({
    page,
  }, info) => {
    test.setTimeout(120000);
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.addInitScript(() => {
      if (!localStorage.getItem('redesign-fixture')) {
        localStorage.setItem(
          'mothline-save',
          JSON.stringify({
            version: 3,
            garden: null,
            settings: { music: false, sfx: false, reducedMotion: true },
            unlocked: 19,
            medals: Array(20).fill(0),
            tutorial: true,
          }),
        );
        localStorage.setItem('redesign-fixture', 'yes');
      }
    });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.locator(`[data-garden="${room}"]`).tap();
    await page.getByTestId('new-game').tap();
    const plan = bestBuild(room);
    expect(plan.garden.status).toBe('win');
    let active = false;
    for (let n = 0; n < 80; n++) {
      const g: Garden = await page.evaluate(
        () => JSON.parse(localStorage.getItem('mothline-save')!).garden,
      );
      if (['win', 'loss'].includes(g.status)) break;
      if (g.status === 'build') {
        for (const a of plan.actions.filter((a) => a.wave === g.wave)) {
          await page.locator(`[data-slot="${a.slot}"]`).tap();
          if (a.kind) await page.locator(`[data-lamp="${a.kind}"]`).tap();
          else await page.locator(`[data-branch="${a.branch}"]`).tap();
        }
        if (g.wave === 1) {
          await page.screenshot({
            path: `evidence/${info.project.name}-garden-${room + 1}-build.png`,
            fullPage: true,
          });
          await page.reload();
          await page.getByTestId('continue').tap();
          await page.getByTestId('resume').tap();
        }
        await page.locator('[data-action=wave]').tap();
      }
      await page.clock.runFor(5000);
      if (!active) {
        await page.screenshot({
          path: `evidence/${info.project.name}-garden-${room + 1}-active.png`,
          fullPage: true,
        });
        active = true;
      }
    }
    const result: Garden = await page.evaluate(
      () => JSON.parse(localStorage.getItem('mothline-save')!).garden,
    );
    expect(result.status).toBe('win');
    expect(errors).toEqual([]);
    await expect(page.getByRole('dialog')).toContainText('GARDEN DEFENDED');
    await page.screenshot({
      path: `evidence/${info.project.name}-garden-${room + 1}-won.png`,
      fullPage: true,
    });
  });
