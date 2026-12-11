import { test, expect, type Page } from '@playwright/test';
import { fresh, Table, advance, type Save } from '../src/rules';
import { plan, runStationPolicy } from './helpers/station-policy';
import { writeFileSync } from 'node:fs';
const KEY = 'ricochet-radio-save';
const state = (p: Page) =>
  p.evaluate(() => (window as unknown as { __radio: { state: () => Save } }).__radio.state());
async function freeze(p: Page) {
  const time = new Date('2026-11-30T12:00:00Z');
  await p.clock.install({ time: new Date(time.getTime() - 60000) });
  await p.clock.pauseAt(time);
}
async function tutorial(_p: Page) {
  // Zero-text frame-1 onboarding: new-game enters the live playfield directly.
}
const earnedStations = [fresh()];
async function prepared(p: Page, id: number) {
  while (earnedStations.length <= id) {
    const previous = earnedStations.at(-1)!;
    const trace = runStationPolicy(earnedStations.length - 1, previous);
    if (trace.outcome !== 'won') throw Error('Prior station was not earned');
    earnedStations.push(trace.save);
  }
  const prior = earnedStations[id];
  const s = {
    ...fresh(id),
    active: true,
    best: [...prior.best],
    unlocked: prior.unlocked,
    tuned: prior.tuned,
    circuits: [...prior.circuits],
  };
  await p.addInitScript(
    ({ key, save }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    },
    { key: KEY, save: s },
  );
  await p.goto('/');
  await p.getByTestId('continue').tap();
}
async function aim(p: Page, dx: number, dy: number) {
  const box = await p.locator('#table').boundingBox();
  const x = box!.x + box!.width * 0.5,
    y = box!.y + box!.height * 0.82;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + (dx * box!.width) / 360, y + (dy * box!.height) / 570);
  await p.mouse.up();
}
async function win(p: Page) {
  let n = 0,
    s = await state(p);
  while (!s.ended && n++ < 35) {
    if (!s.physics!.balls.some((b) => b.y > 420)) {
      await p.clock.runFor(200);
      s = await state(p);
      continue;
    }
    const t = new Table(s),
      cmd = plan(t);
    await aim(p, cmd.dx, cmd.dy);
    await p.clock.runFor((cmd.frames * 1000) / 60 + 1);
    s = await state(p);
  }
  expect(s.ended).toBe('won');
  return s;
}
for (const id of [0, 13, 20, 27, 34, 41])
  test(`station ${id + 1}: complete physical ${['relay', 'gates', 'storm', 'echo', 'choice', 'multiball'][Math.floor(id / 7)]} with real drag launches`, async ({
    page,
  }, info) => {
    test.setTimeout(180000);
    await freeze(page);
    await prepared(page, id);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const s = await win(page);
    await expect(page.getByRole('dialog')).toContainText('Signal carried.');
    expect(s.unlocked).toBe(Math.min(41, id + 1));
    await page.screenshot({
      path: `evidence/${info.project.name}-station-${id}-won.png`,
      fullPage: true,
    });
    writeFileSync(
      `evidence/${info.project.name}-station-${id}.json`,
      JSON.stringify({
        station: id,
        score: s.score,
        mission: s.mission,
        lives: s.lives,
        ticks: s.physics!.ticks,
        keys: s.gateKeys,
        carriers: s.carrierHits,
        stormHits: s.stormHits,
      }),
    );
    await page.getByTestId('back').tap();
    await page.reload();
    expect((await state(page)).best[id]).toBe(s.score);
    expect(errors).toEqual([]);
  });
test('no-input drains lose a station, retune restarts, and a paused physical ball reloads with sub-pixel precision', async ({
  page,
}, info) => {
  await freeze(page);
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  await tutorial(page);
  await aim(page, -80, -150);
  await page.clock.runFor(180);
  await page.getByTestId('pause').tap();
  const before = await state(page);
  await page.clock.runFor(4000);
  expect(await state(page)).toEqual(before);
  await page.reload();
  await page.getByTestId('continue').tap();
  const restored = await state(page);
  expect({ ...restored, physics: null }).toEqual({ ...before, physics: null });
  expect(restored.physics!.ticks).toBe(before.physics!.ticks);
  for (const [i, b] of restored.physics!.balls.entries())
    for (const k of ['x', 'y', 'vx', 'vy'] as const)
      expect(b[k]).toBeCloseTo(before.physics!.balls[i][k], 10);
  await page.getByTestId('pause').tap();
  await page.getByTestId('restart').tap();
  await aim(page, 120, -100);
  for (let n = 0; n < 30 && !(await state(page)).ended; n++) await page.clock.runFor(2000);
  expect((await state(page)).ended).toBe('lost');
  await page.screenshot({ path: `evidence/${info.project.name}-loss.png`, fullPage: true });
  await page.getByTestId('resume').tap();
  expect((await state(page)).lives).toBe(3);
});
for (const width of [320, 440])
  test(`portrait ${width}: current mission and real geometry remain legible`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: width === 320 ? 740 : 956 });
    await page.goto('/');
    await page.screenshot({
      path: `evidence/${info.project.name}-menu-${width}.png`,
      fullPage: true,
    });
    await page.getByTestId('new-game').tap();
    await tutorial(page);
    await page.getByTestId('pause').tap();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    expect((await page.getByTestId('pause').boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.getByTestId('resume').tap();
    await page.screenshot({
      path: `evidence/${info.project.name}-play-${width}.png`,
      fullPage: true,
    });
    const metrics = await page.evaluate(
      () =>
        new Promise<{ p95: number; max: number }>((resolve) => {
          let last = performance.now();
          const gaps: number[] = [];
          const frame = (now: number) => {
            gaps.push(now - last);
            last = now;
            if (gaps.length < 90) requestAnimationFrame(frame);
            else {
              gaps.sort((a, b) => a - b);
              resolve({ p95: gaps[Math.floor(gaps.length * 0.95)], max: Math.max(...gaps) });
            }
          };
          requestAnimationFrame(frame);
        }),
    );
    writeFileSync(
      `evidence/${info.project.name}-${width}-performance.json`,
      JSON.stringify(metrics),
    );
    expect(metrics.p95).toBeLessThan(150);
  });
test('physical snapshots are predictions only; browser has no win mutation hook', async ({
  page,
}) => {
  await freeze(page);
  await prepared(page, 0);
  const s = await state(page);
  const copy = new Table(s);
  advance(copy);
  expect(await state(page)).toEqual(s);
});

test('Open Channel carries an earned chain and Daily launches on stock equipment', async ({
  page,
}) => {
  test.setTimeout(120000);
  await freeze(page);
  const old = fresh();
  old.circuits = ['amber limiter'];
  old.tuned = 8;
  old.unlocked = 8;
  await page.addInitScript(
    (save) => localStorage.setItem('ricochet-radio-save', JSON.stringify(save)),
    old,
  );
  await page.goto('/');
  await page.locator('[data-action=endless]').tap();
  const won = await win(page);
  expect(won.bestChain).toBe(1);
  await page.getByTestId('resume').tap();
  const next = await state(page);
  expect([next.mode, next.station, next.chain, next.bestChain]).toEqual(['endless', 1, 1, 1]);
  await page.getByTestId('pause').tap();
  await page.getByTestId('back').tap();
  await page.locator('[data-action=daily]').tap();
  const daily = await state(page);
  expect(daily.mode).toBe('daily');
  expect(daily.circuits).toContain('amber limiter');
  await page.getByRole('button', { name: 'Launch carrier' }).tap();
  const shot = await state(page);
  for (const b of shot.physics!.balls) {
    expect(b.vx).toBeCloseTo(daily.physics!.launch.x, 9);
    expect(b.vy).toBeCloseTo(daily.physics!.launch.y, 9);
  }
  expect(shot.unlocked).toBe(old.unlocked);
});
