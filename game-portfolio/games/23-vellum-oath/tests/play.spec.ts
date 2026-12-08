import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { choose, revision, reach } from './policy';
import { makeRun, freshCareer, type Run } from '../src/rules';
import { SCHOOLS } from '../src/content';
const KEY = 'vellum-oath-save';
const state = (page: Page) =>
  page.evaluate(() => (window as unknown as { __vellum: { state: () => Run } }).__vellum.state());
async function lesson(page: Page) {
  while (await page.getByTestId('practice').count()) {
    await page.getByTestId('practice').tap();
    const next = page.locator('[data-action=lesson]');
    if (await next.count()) await next.tap();
    else {
      await page.getByTestId('tutorial-start').tap();
      break;
    }
  }
}
async function start(page: Page) {
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  await lesson(page);
  await expect(page.getByTestId('game-board')).toBeVisible();
}
async function earned(page: Page, stage: number) {
  let result: ReturnType<typeof reach> | undefined;
  for (const s of SCHOOLS) {
    for (const seed of [1, 9, 42]) {
      try {
        result = stage
          ? reach(s.id, seed, stage)
          : { r: makeRun(s.id, 'campaign', seed), c: freshCareer() };
        break;
      } catch {
        /* Try another legal path, never grant victory or inventory. */
      }
    }
    if (result) break;
  }
  if (!result) throw Error(`No legal route to ${stage}`);
  await page.addInitScript(
    ({ key, save }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    },
    {
      key: KEY,
      save: {
        version: 1,
        career: result.c,
        run: result.r,
        seen: true,
        settings: { music: false, sfx: false, reducedMotion: true },
      },
    },
  );
  await page.goto('/');
  await page.getByTestId('continue').tap();
  return result;
}
async function input(page: Page, r: Run) {
  if (r.status === 'battle') {
    const m = choose(r);
    if (m.kind === 'end') await page.getByTestId('end-beat').tap();
    else if (m.kind === 'break') await page.locator(`[data-break="${m.index}"]`).tap();
    else {
      await page.locator(`[data-hand="${m.index}"]`).tap();
      await page.getByTestId(m.kind === 'play' ? 'write' : 'seal').tap();
    }
  } else if (r.status === 'reward') {
    const choice = revision(r);
    if (choice === 'rest') await page.locator('[data-revise=rest]').tap();
    else if (choice.startsWith('refine:'))
      await page.locator(`[data-refine="${choice.slice(7)}"]`).tap();
    else await page.locator(`.rewards [data-card="${choice}"]`).tap();
  } else if (r.status === 'chapter') await page.getByTestId('next-chapter').tap();
  else throw Error(`Unexpected ${r.status}`);
}
for (const [title, stage, target] of [
  ['first', 0, 6],
  ['middle', 24, 30],
  ['final', 42, 48],
] as const) {
  test(`${title} six-duel chapter is won with actual card, seal and revision inputs`, async ({
    page,
  }, info) => {
    test.setTimeout(240000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await earned(page, stage);
    let r = await state(page),
      actions = 0;
    while (r.depth < target && r.status !== 'won' && actions++ < 1400) {
      expect(r.status).not.toBe('lost');
      await input(page, r);
      r = await state(page);
      if (actions === 8) {
        await page.getByTestId('pause').tap();
        await expect(page.getByTestId('resume')).toBeVisible();
        await page.getByTestId('resume').tap();
        await page.reload();
        await page.getByTestId('continue').tap();
        expect(await state(page)).toEqual(r);
      }
    }
    expect(actions).toBeLessThan(1400);
    expect(r.depth).toBe(target);
    expect(r.status).toBe(stage === 42 ? 'won' : 'chapter');
    expect(r.history.length).toBe(target);
    expect(errors).toEqual([]);
    mkdirSync('evidence', { recursive: true });
    writeFileSync(
      `evidence/${info.project.name}-${title}-chapter.json`,
      JSON.stringify(
        { actions, duels: r.depth, turns: r.turns, breaks: r.breaks, hp: r.hp, history: r.history },
        null,
        2,
      ),
    );
    await page.screenshot({
      path: `evidence/${info.project.name}-${title}-victory.png`,
      fullPage: true,
    });
  });
}
test('onboarding, touch seals, failure, restart, pause, settings and retained save', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  mkdirSync('screenshots', { recursive: true });
  await page.goto('/');
  await page.screenshot({ path: 'screenshots/01-title.png' });
  await page.screenshot({ path: `evidence/${info.project.name}-menu.png`, fullPage: true });
  await page.locator('.seed-field input').fill('1');
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.locator('.onboarding-target')).toBeVisible();
  await expect(page.locator('.ghost-hand')).toBeVisible();
  await page.screenshot({ path: 'screenshots/02-onboarding.png' });
  await page.screenshot({ path: `evidence/${info.project.name}-tutorial.png`, fullPage: true });
  await page.locator('[data-hand="0"]').tap();
  await expect(page.locator('.ghost-hand')).toHaveCount(0);
  await page.getByTestId('seal').tap();
  expect((await state(page)).laws.length).toBe(1);
  await page.locator('[data-hand="0"]').tap();
  await page.getByTestId('write').tap();
  await page.screenshot({ path: 'screenshots/03-gameplay.png' });
  await page.locator('[data-break="0"]').tap();
  expect((await state(page)).debt).toBe(2);
  await page.getByTestId('pause').tap();
  const before = await state(page);
  await page.getByTestId('settings').tap();
  await page.getByTestId('music').uncheck();
  await page.getByTestId('sfx').uncheck();
  await page.getByTestId('reducedMotion').check();
  await page.screenshot({ path: `evidence/${info.project.name}-settings.png`, fullPage: true });
  await page.getByTestId('back').tap();
  expect(await state(page)).toEqual(before);
  await page.getByTestId('resume').tap();
  await page.reload();
  await page.getByTestId('continue').tap();
  expect(await state(page)).toEqual(before);
  for (let n = 0; n < 60 && (await state(page)).status !== 'lost'; n++) {
    const current = (await state(page)).status;
    if (current === 'battle') await page.getByTestId('end-beat').tap();
    else if (current === 'reward') await page.locator('[data-revise=rest]').tap();
    else break;
  }
  await expect(page.locator('[data-outcome=lost]')).toBeVisible();
  await page.screenshot({ path: 'screenshots/04-gameover.png' });
  await page.getByTestId('restart').tap();
  expect((await state(page)).hp).toBe((await state(page)).maxHp);
  await page.getByTestId('pause').tap();
  await page.getByTestId('restart').tap();
  expect((await state(page)).beat).toBe(0);
  expect(errors).toEqual([]);
});
for (const width of [320, 440])
  test(`portrait ${width}: readable hand and controls, stable input and frame pacing`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: width === 320 ? 740 : 956 });
    await start(page);
    await page.locator('[data-hand="0"]').tap();
    await page.getByTestId('write').scrollIntoViewIfNeeded();
    const rect = await page.getByTestId('write').boundingBox();
    expect(rect!.height).toBeGreaterThanOrEqual(44);
    expect(rect!.width).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({
      path: `evidence/${info.project.name}-play-${width}.png`,
      fullPage: true,
    });
    const metrics = await page.evaluate(
      () =>
        new Promise<{ p95: number; max: number }>((resolve) => {
          const gaps: number[] = [];
          let last = performance.now();
          const tick = (now: number) => {
            gaps.push(now - last);
            last = now;
            if (gaps.length < 90) requestAnimationFrame(tick);
            else {
              gaps.sort((a, b) => a - b);
              resolve({ p95: gaps[Math.floor(gaps.length * 0.95)], max: Math.max(...gaps) });
            }
          };
          requestAnimationFrame(tick);
        }),
    );
    writeFileSync(
      `evidence/${info.project.name}-${width}-performance.json`,
      JSON.stringify(metrics),
    );
    expect(metrics.p95).toBeLessThan(150);
    await page.getByTestId('write').tap();
    expect((await state(page)).played).toBe(1);
  });
for (const failure of ['corrupt', 'old', 'denied'])
  test(`${failure} storage recovers without blocking play`, async ({ page }) => {
    await page.addInitScript(
      ({ key, failure }) => {
        if (failure === 'denied') {
          Storage.prototype.getItem = () => {
            throw new Error('denied');
          };
          Storage.prototype.setItem = () => {
            throw new Error('denied');
          };
        } else
          localStorage.setItem(key, failure === 'old' ? JSON.stringify({ version: 0 }) : '{bad');
      },
      { key: KEY, failure },
    );
    await start(page);
    await page.getByTestId('end-beat').tap();
    expect((await state(page)).beat).toBe(1);
    await expect(page.locator('#platform-notice')).toBeVisible();
  });
test('offline reload retains a real action and all original artwork is cached', async ({
  page,
  context,
}) => {
  const failed: string[] = [];
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(r.url());
  });
  await start(page);
  await page.getByTestId('end-beat').tap();
  const before = await state(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByTestId('continue').tap();
  expect(await state(page)).toEqual(before);
  expect(
    await page.evaluate(async () => {
      const r = await fetch('/oath-houses.webp');
      return r.ok && (await r.arrayBuffer()).byteLength > 100000;
    }),
  ).toBe(true);
  await context.setOffline(false);
  expect(failed).toEqual([]);
});
test('backgrounding pauses the duel and preserves state', async ({ page }) => {
  await start(page);
  const r = await state(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByTestId('resume')).toBeVisible();
  expect(await state(page)).toEqual(r);
  await page.evaluate(() =>
    Object.defineProperty(document, 'hidden', { configurable: true, value: false }),
  );
  await page.getByTestId('resume').tap();
  expect(await state(page)).toEqual(r);
});
