import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { career, decision, voyage } from './policy';
import { COMMISSIONS, fallback, start, progress, type Save } from '../src/rules';
const KEY = 'brine-brass-save';
const state = (p: Page) =>
  p.evaluate(() => (window as unknown as { __brine: { state: () => Save } }).__brine.state());
async function firstMove(p: Page) {
  const board = p.getByTestId('game-board');
  const box = await board.boundingBox();
  if (!box) throw Error('Missing abyss board');
  await p.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.54);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.54);
  await p.mouse.up();
}
async function begin(p: Page) {
  await p.goto('/');
  await p.getByTestId('new-game').tap();
  await expect(p.getByTestId('game-board')).toBeVisible();
  await firstMove(p);
}
async function freeze(p: Page) {
  const time = new Date('2026-11-30T12:00:00Z');
  await p.clock.install({ time: new Date(time.getTime() - 5_000) });
  await p.clock.pauseAt(time);
}
async function prepared(p: Page, region: number, commission = region * 8) {
  const save = region ? career(region) : fallback();
  save.seen = true;
  let seed = 1;
  while (seed < 51) {
    const trial = voyage(seed, region, commission).r;
    if (trial.phase === 'landed' && progress(trial) >= COMMISSIONS[commission].goal) break;
    seed++;
  }
  expect(seed).toBeLessThan(51);
  save.run = start(seed, region, [], commission);
  await p.addInitScript(
    ({ key, save }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    },
    { key: KEY, save },
  );
  await p.goto('/');
  await p.getByTestId('continue').tap();
}
async function trip(p: Page, fail = false) {
  // The field and pedal stay in place for this fixed-viewport voyage.
  const box = await p.getByTestId('game-board').boundingBox();
  const b = await p.getByTestId('reel').boundingBox();
  if (!box || !b) throw Error('Missing voyage controls');
  let held = false,
    n = 0;
  while (n++ < 1500) {
    const r = (await state(p)).run!;
    if (r.phase === 'landed' || r.phase === 'lost') break;
    const d = decision(r);
    if (d.drop) await p.getByTestId('release').tap();
    if (r.phase === 'descent') {
      await p.mouse.move(
        box!.x + Math.max(0.04, Math.min(0.96, d.target)) * box!.width,
        box!.y + box!.height * 0.5,
      );
    } else {
      const wants = fail || d.hold;
      if (wants && !held) {
        await p.mouse.move(b!.x + b!.width * 0.5, b!.y + b!.height * 0.5);
        await p.mouse.down();
        held = true;
      } else if (!wants && held) {
        await p.mouse.up();
        held = false;
      }
    }
    await p.clock.fastForward(100);
  }
  if (held) await p.mouse.up();
  expect(n).toBeLessThan(1500);
  return (await state(p)).run!;
}
for (const region of [0, 3, 5])
  test(`depth ${region + 1}: complete real steering/reel trip, land warrant and bank`, async ({
    page,
  }, info) => {
    test.setTimeout(180000);
    await freeze(page);
    await prepared(page, region);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const r = await trip(page);
    expect(r.phase).toBe('landed');
    expect(r.catches.length).toBeGreaterThanOrEqual(2);
    expect(r.bestCatchCombo).toBeGreaterThanOrEqual(2);
    expect(progress(r)).toBeGreaterThanOrEqual(COMMISSIONS[r.commission].goal);
    await expect(page.getByTestId('bank')).toBeVisible();
    await page.screenshot({
      path: `evidence/${info.project.name}-region-${region}-landed.png`,
      fullPage: true,
    });
    const before = (await state(page)).credits;
    await page.getByTestId('bank').tap();
    expect((await state(page)).credits).toBeGreaterThan(before);
    expect((await state(page)).completed).toContain(r.commission);
    await page.reload();
    expect((await state(page)).completed).toContain(r.commission);
    expect(errors).toEqual([]);
    mkdirSync('evidence', { recursive: true });
    writeFileSync(
      `evidence/${info.project.name}-region-${region}-trip.json`,
      JSON.stringify({
        seed: r.seed,
        ticks: r.tick,
        integrity: r.integrity,
        catches: r.catches,
        depth: r.maxDepth,
        commission: r.commission,
      }),
    );
  });
test('constant reel pressure loses a late haul; retry is playable and loss does not bank', async ({
  page,
}) => {
  test.setTimeout(180000);
  await freeze(page);
  await prepared(page, 5);
  const before = (await state(page)).credits;
  const r = await trip(page, true);
  expect(r.phase).toBe('lost');
  await expect(page.getByTestId('retry')).toBeVisible();
  expect((await state(page)).credits).toBe(before);
  expect((await state(page)).stats.lost).toBe(1);
  await page.getByTestId('retry').tap();
  expect((await state(page)).run!.phase).toBe('descent');
});
test('interactive onboarding, pause/reload/restart and independent audio settings', async ({
  page,
}, info) => {
  await freeze(page);
  await page.goto('/');
  await page.screenshot({ path: `evidence/${info.project.name}-menu.png`, fullPage: true });
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.getByTestId('first-move')).toBeVisible();
  await page.screenshot({ path: `evidence/${info.project.name}-onboarding.png`, fullPage: true });
  await firstMove(page);
  await page.clock.runFor(800);
  await page.getByTestId('pause').tap();
  const before = (await state(page)).run;
  await page.clock.runFor(3000);
  expect((await state(page)).run).toEqual(before);
  await page.getByTestId('settings').tap();
  await page.getByTestId('music').uncheck();
  await page.getByTestId('sfx').uncheck();
  await page.getByTestId('reducedMotion').check();
  await page.screenshot({ path: `evidence/${info.project.name}-settings.png`, fullPage: true });
  await page.getByTestId('back').tap();
  await page.getByTestId('resume').tap();
  await page.reload();
  await page.getByTestId('continue').tap();
  expect((await state(page)).run).toEqual(before);
  expect((await state(page)).settings).toEqual({ music: false, sfx: false, reducedMotion: true });
  await page.getByTestId('pause').tap();
  await page.getByTestId('restart').tap();
  expect((await state(page)).run!.depth).toBe(0);
});
for (const width of [320, 440])
  test(`portrait ${width}: playfield, touch targets, menu and live HUD fit`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: width === 320 ? 740 : 956 });
    await begin(page);
    await expect.poll(async () => (await state(page)).run!.depth).toBeGreaterThan(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    expect((await page.getByTestId('reel').boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const r = (await state(page)).run!;
    await expect(page.locator('#depth')).not.toHaveText('0m');
    await page.screenshot({
      path: `evidence/${info.project.name}-play-${width}.png`,
      fullPage: true,
    });
    expect(r.phase).toBe('descent');
    const metrics = await page.evaluate(
      () =>
        new Promise<{ p95: number; max: number }>((resolve) => {
          let last = performance.now();
          const gaps: number[] = [];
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
  });
for (const fault of ['corrupt', 'old', 'denied'])
  test(`${fault} storage keeps the expedition playable`, async ({ page }) => {
    await page.addInitScript(
      ({ key, fault }) => {
        if (fault === 'denied') {
          Storage.prototype.getItem = () => {
            throw Error('denied');
          };
          Storage.prototype.setItem = () => {
            throw Error('denied');
          };
        } else
          localStorage.setItem(
            key,
            fault === 'corrupt' ? '{broken' : JSON.stringify({ version: 1, run: {} }),
          );
      },
      { key: KEY, fault },
    );
    await begin(page);
    await expect(page.locator('#platform-notice')).toBeVisible();
    await expect.poll(async () => (await state(page)).run!.depth).toBeGreaterThan(0);
  });
test('offline reload retains paused voyage, and backgrounding suspends simulation', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await begin(page);
  await page.getByTestId('pause').tap();
  const before = (await state(page)).run;
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByTestId('continue').tap();
  expect((await state(page)).run!.seed).toBe(before!.seed);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByTestId('resume')).toBeVisible();
  const paused = (await state(page)).run;
  await page.waitForTimeout(300);
  expect((await state(page)).run).toEqual(paused);
  await context.setOffline(false);
  expect(errors).toEqual([]);
});
test('a rescue warrant uses actual release input and the funded locker swaps sidegrades', async ({
  page,
}) => {
  test.setTimeout(180000);
  await freeze(page);
  await prepared(page, 0, 2);
  const r = await trip(page);
  expect(r.phase).toBe('landed');
  expect(r.released).toBeGreaterThanOrEqual(2);
  await page.getByTestId('bank').tap();
  expect((await state(page)).completed).toContain(2);
  await page.locator('[data-action="buy:0"]').tap();
  expect((await state(page)).loadout).toContain(0);
  await page.locator('[data-action="buy:1"]').tap();
  expect((await state(page)).loadout).toContain(1);
  expect((await state(page)).loadout).not.toContain(0);
  await page.locator('[data-action="equip:0"]').tap();
  expect((await state(page)).loadout).toContain(0);
  await page.reload();
  expect((await state(page)).loadout).toContain(0);
});
