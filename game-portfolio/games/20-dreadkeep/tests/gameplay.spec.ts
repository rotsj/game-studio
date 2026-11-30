import { test, expect, type Page } from '@playwright/test';
import { campaign, plan, prepare } from './policy';
import { createRun, canPlace, buyEquipment, toggleEquipment, type Run } from '../src/rules';
import { TOOL } from '../src/content';
import { writeFileSync } from 'node:fs';
const read = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __dreadkeep: { state: () => Run } }).__dreadkeep.state(),
  );
/** A result overlay may replace the board between choosing and tapping a cell. */
async function boundedClick(page: Page, selector: string) {
  try {
    await page.locator(selector).click({ timeout: 2000 });
    return true;
  } catch (error) {
    const phase = await read(page)
      .then((g) => g.phase)
      .catch(() => undefined);
    if (phase === 'won' || phase === 'lost') return false;
    throw error;
  }
}
async function begin(page: Page) {
  await page.getByTestId('new-game').click();
  while (await page.locator('[data-action-lesson]').count())
    await page.locator('[data-action-lesson]').click();
  if (await page.getByTestId('tutorial-start').count())
    await page.getByTestId('tutorial-start').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
}
async function build(page: Page, g: Run) {
  const choice = plan(g);
  if (!choice) return false;
  if (!(await boundedClick(page, `[data-tool="${choice.id}"]`))) return false;
  return boundedClick(page, `[data-floor="${choice.floor}"][data-x="${choice.x}"]`);
}
async function defendUI(page: Page, label: string) {
  const start = Date.now();
  let actions = 0,
    captured = false;
  const speed = (await read(page)).stage.id >= 75 ? 1 : 3;
  if (speed === 3) {
    await page.locator('[data-action="speed"]').click();
    await page.locator('[data-action="speed"]').click();
  }
  defense: while (Date.now() - start < 480000) {
    const g = await read(page);
    if (g.phase === 'won' || g.phase === 'lost') break;
    if (!captured && g.phase === 'wave' && g.time >= 15) {
      await page.screenshot({ path: `evidence/${label}-battle.png`, fullPage: true });
      captured = true;
    }
    let acted = false;
    if (g.phase === 'build') {
      for (let i = 0; i < 10; i++) {
        const current = await read(page);
        if (!(await build(page, current))) break;
        actions++;
      }
      if (!(await boundedClick(page, '[data-testid="release"]'))) break;
      actions++;
      continue;
    }
    const threats = Array.from({ length: g.stage.floors }, (_, floor) => ({
      floor,
      hs: g.heroes.filter((h) => h.floor === floor),
    })).sort(
      (a, b) =>
        b.hs.length +
        b.floor * 2 * Number(b.hs.length > 0) +
        b.hs.filter((h) => h.carrier).length * 100 -
        (a.hs.length +
          a.floor * 2 * Number(a.hs.length > 0) +
          a.hs.filter((h) => h.carrier).length * 100),
    );
    for (const id of g.loadout.filter((id) => TOOL[id].surface === 'manual')) {
      const target = threats[0];
      if (
        (g.manual[id] ?? 0) <= 0 &&
        g.fear >= TOOL[id].cost &&
        (target.hs.length >= 2 || target.hs.some((h) => h.carrier || h.kind.startsWith('boss')))
      ) {
        if (!(await boundedClick(page, `[data-tool="${id}"]`))) break defense;
        if (['won', 'lost'].includes((await read(page)).phase)) break defense;
        if (!(await boundedClick(page, `[data-floor="${target.floor}"][data-x="2"]`)))
          break defense;
        actions++;
        acted = true;
        break;
      }
    }
    if (!acted && plan(g)) {
      const p = plan(g)!;
      if (!canPlace(g, p.id, p.floor, p.x)) {
        await build(page, g);
        actions++;
        acted = true;
      }
    }
    if (!acted) await page.waitForTimeout(150);
  }
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'won');
  const final = await read(page);
  expect(final.phase).toBe('won');
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('dreadkeep-save')!).run.phase),
  ).toBe('won');
  expect(final.rewarded).toBe(true);
  await page.screenshot({ path: `evidence/${label}-victory.png`, fullPage: true });
  writeFileSync(
    `evidence/${label}-session.json`,
    JSON.stringify(
      {
        wallSeconds: (Date.now() - start) / 1000,
        simulationSeconds: final.time,
        actions,
        stage: final.stage.id,
        kills: final.stats.kills,
        manualHits: final.stats.manual,
        spent: final.stats.spent,
        crown: final.crown,
        note: 'Actual UI clicks; normal speed for the final siege and user-selectable 3× elsewhere. Later stages resume legally earned model campaign careers; final-siege relics are purchased with earned coins. No free stats or currency.',
      },
      null,
      2,
    ),
  );
  return final;
}
for (const stage of [0, 44, 89])
  test(`actual touch controls defend campaign siege ${stage + 1}`, async ({ page }, info) => {
    test.setTimeout(stage === 89 ? 540000 : 120000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    if (stage > 0) {
      const c = campaign('balanced', stage).c;
      expect(c.unlocked).toBe(stage);
      prepare(c);
      if (stage >= 75)
        for (const id of ['purse', 'clock', 'rime']) {
          expect(buyEquipment(c, id)).toBe(true);
          expect(toggleEquipment(c, id)).toBe(true);
        }
      const run = createRun(c, stage);
      await page.addInitScript(
        ({ career, run }) =>
          localStorage.setItem(
            'dreadkeep-save',
            JSON.stringify({
              version: 1,
              career,
              run,
              tutorial: true,
              settings: { music: false, sfx: false, reducedMotion: true },
              dailyRecords: {},
            }),
          ),
        { career: c, run },
      );
    }
    await page.goto('/');
    if (stage === 0) await begin(page);
    else await page.getByTestId('continue').click();
    const observed = await read(page);
    const stillOwned = await page.evaluate(() => {
      const api = (window as unknown as { __dreadkeep: { state: () => Run } }).__dreadkeep;
      const copy = api.state();
      copy.fear = 0;
      return api.state().fear;
    });
    expect(stillOwned).toBe(observed.fear);
    await defendUI(page, `${info.project.name}-stage-${stage + 1}`);
    expect(errors).toEqual([]);
  });
test('leaving the keep undefended causes a real captive escape', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/');
  await begin(page);
  await page.locator('[data-action="speed"]').click();
  await page.locator('[data-action="speed"]').click();
  await page.getByTestId('release').click();
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'lost', {
    timeout: 75000,
  });
  const g = await read(page);
  expect(g.captive).toBe('escaped');
  expect(g.phase).toBe('lost');
});
test('live build controls stay attached while selecting a trap and opening the gate', async ({
  page,
}) => {
  await page.goto('/');
  await begin(page);
  const stable = await page.evaluate(async () => {
    const tool = document.querySelector('[data-tool="teeth"]');
    const release = document.querySelector('[data-testid="release"]');
    await new Promise((resolve) => window.setTimeout(resolve, 1100));
    return {
      tool: document.querySelector('[data-tool="teeth"]') === tool,
      release: document.querySelector('[data-testid="release"]') === release,
    };
  });
  expect(stable).toEqual({ tool: true, release: true });

  await page.locator('[data-tool="teeth"]').click();
  await expect(page.locator('[data-tool="teeth"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-floor="0"][data-x="2"]').click();
  await expect.poll(() => read(page).then((g) => g.fixtures.length)).toBe(1);
  await page.getByTestId('release').click();
  await expect.poll(() => read(page).then((g) => g.phase)).toBe('wave');
});
test('surface stacking, upgrades, recycling and workshop purchases use touch controls', async ({
  page,
}) => {
  await page.goto('/');
  await begin(page);
  await page.locator('[data-tool="teeth"]').click();
  await page.locator('[data-floor="0"][data-x="2"]').click();
  await page.locator('[data-tool="scythe"]').click();
  await page.locator('[data-floor="0"][data-x="2"]').click();
  let g = await read(page);
  expect(g.fixtures).toHaveLength(2);
  await page.locator('[data-improve]').first().click();
  g = await read(page);
  expect(g.fixtures[0].level).toBe(2);
  await page.locator('[data-recycle]').first().click();
  g = await read(page);
  expect(g.fixtures).toHaveLength(1);
  await page.reload();
  await page.getByTestId('continue').click();
  expect((await read(page)).fixtures).toHaveLength(1);
});

test('a complete daily played through real controls produces a server-verifiable replay', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await page.goto('/');
  await page.locator('[data-action="daily"]').click();
  while (await page.locator('[data-action-lesson]').count())
    await page.locator('[data-action-lesson]').click();
  if (await page.getByTestId('tutorial-start').count())
    await page.getByTestId('tutorial-start').click();
  const final = await defendUI(page, info.project.name + '-daily');
  const replay = await page.evaluate(
    () => JSON.parse(localStorage.getItem('dreadkeep-save')!).dailyReplay,
  );
  const { verifyReplay, dailyScore } = await import('../src/replay');
  expect(replay.events.length).toBeGreaterThan(20);
  expect(verifyReplay(replay)?.score).toBe(dailyScore(final));
  await page.reload();
  const restored = await page.evaluate(
    () => JSON.parse(localStorage.getItem('dreadkeep-save')!).dailyReplay,
  );
  expect(verifyReplay(restored)).toEqual(verifyReplay(replay));
});
