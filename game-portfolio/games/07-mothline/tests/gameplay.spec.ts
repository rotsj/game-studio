import { test, expect, type Locator } from '@playwright/test';
import { type Garden, routeFor } from '../src/rules';
import { bestBuild } from './policies';
test.use({ deviceScaleFactor: process.env.CI ? 1 : 2 });
async function campaignTap(locator: Locator, label: string) {
  try {
    await locator.tap({ timeout: 6000 });
  } catch (error) {
    throw new Error(
      `Campaign touch input failed: ${label}. ${error instanceof Error ? error.message : error}`,
    );
  }
}
for (const room of [0, 5, 10, 17, 19])
  test(`garden ${room + 1}: adapts tower placement and branches to ${routeFor(room)}`, async ({
    page,
  }, info) => {
    // The final garden takes ~90s in local software Chromium; hosted CPUs need
    // headroom. Every touch remains bounded and virtual advancement is finite.
    test.setTimeout(process.env.CI ? 240000 : 120000);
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
    await campaignTap(page.locator(`[data-garden="${room}"]`), `garden ${room + 1} selection`);
    await campaignTap(page.getByTestId('new-game'), `garden ${room + 1} start`);
    const plan = bestBuild(room);
    expect(plan.garden.status).toBe('win');
    let active = false;
    const reportedWaves = new Set<number>();
    for (let n = 0; n < 80; n++) {
      const g: Garden = await page.evaluate(
        () => JSON.parse(localStorage.getItem('mothline-save')!).garden,
      );
      if (['win', 'loss'].includes(g.status)) break;
      if (g.status === 'build') {
        if (!reportedWaves.has(g.wave)) {
          reportedWaves.add(g.wave);
          console.info(`[campaign] garden=${room + 1} wave=${g.wave + 1} build`);
        }
        for (const a of plan.actions.filter((a) => a.wave === g.wave)) {
          await campaignTap(
            page.locator(`[data-slot="${a.slot}"]`),
            `garden ${room + 1} wave ${g.wave + 1} pad ${a.slot + 1}`,
          );
          if (a.kind)
            await campaignTap(
              page.locator(`[data-lamp="${a.kind}"]`),
              `garden ${room + 1} wave ${g.wave + 1} ${a.kind}`,
            );
          else
            await campaignTap(
              page.locator(`[data-branch="${a.branch}"]`),
              `garden ${room + 1} wave ${g.wave + 1} ${a.branch}`,
            );
        }
        if (g.wave === 1) {
          await page.screenshot({
            path: `evidence/${info.project.name}-garden-${room + 1}-build.png`,
            fullPage: true,
          });
          await page.reload();
          await campaignTap(page.getByTestId('continue'), `garden ${room + 1} continue`);
          await campaignTap(page.getByTestId('resume'), `garden ${room + 1} resume`);
        }
        await campaignTap(
          page.locator('[data-action=wave]'),
          `garden ${room + 1} wave ${g.wave + 1} launch`,
        );
      }
      const advanceStart = performance.now();
      await page.clock.runFor(5000);
      const advanceMs = performance.now() - advanceStart;
      if (advanceMs > 5000)
        console.info(
          `[campaign] garden=${room + 1} wave=${g.wave + 1} advance=${n + 1} wallMs=${Math.round(advanceMs)}`,
        );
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
    await expect(page.getByRole('dialog', { name: 'Garden defended', exact: true })).toBeVisible();
    await page.screenshot({
      path: `evidence/${info.project.name}-garden-${room + 1}-won.png`,
      fullPage: true,
    });
  });
