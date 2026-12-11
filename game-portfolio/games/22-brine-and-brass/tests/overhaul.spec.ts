import { expect, test, type Page } from '@playwright/test';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { decision, voyage } from './policy';
import { fallback, modifiers, start, type Save } from '../src/rules';

const state = (page: Page) =>
  page.evaluate(() => (window as unknown as { __brine: { state: () => Save } }).__brine.state());

async function gesture(page: Page) {
  const board = page.getByTestId('game-board');
  const box = await board.boundingBox();
  if (!box) throw Error('Abyss board was not measurable');
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.55);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.64, box.y + box.height * 0.55);
  await page.mouse.up();
}

async function loadRun(page: Page, region = 5) {
  const save = region ? (() => {
    const s = fallback();
    s.unlocked = region;
    s.seen = true;
    return s;
  })() : fallback();
  save.seen = true;
  let seed = 1;
  while (seed < 80) {
    const trial = voyage(seed, region).r;
    if (trial.phase === 'landed' && trial.catches.length >= 2) break;
    seed++;
  }
  save.run = start(seed, region);
  await page.addInitScript(
    ({ saved }) => localStorage.setItem('brine-brass-save', JSON.stringify(saved)),
    { saved: save },
  );
}

async function drive(page: Page, fail = false) {
  const box = await page.getByTestId('game-board').boundingBox();
  const reel = await page.getByTestId('reel').boundingBox();
  if (!box || !reel) throw Error('Missing dive controls');
  let down = false;
  for (let n = 0; n < 1600; n++) {
    const run = (await state(page)).run!;
    if (run.phase === 'landed' || run.phase === 'lost') break;
    const d = decision(run);
    if (d.drop) await page.getByTestId('release').tap();
    if (run.phase === 'descent') {
      await page.mouse.move(
        box.x + Math.max(0.04, Math.min(0.96, d.target)) * box.width,
        box.y + box.height * 0.55,
      );
    } else {
      if ((fail || d.hold) && !down) {
        await page.mouse.move(reel.x + reel.width / 2, reel.y + reel.height / 2);
        await page.mouse.down();
        down = true;
      } else if (!fail && !d.hold && down) {
        await page.mouse.up();
        down = false;
      }
    }
    await page.clock.fastForward(100);
  }
  if (down) await page.mouse.up();
  return (await state(page)).run!;
}

test('mobile art direction, first-move affordance, combo route and instant retry are inspectable', async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await page.clock.install({ time: new Date('2026-12-03T11:59:55Z') });
  await page.clock.pauseAt(new Date('2026-12-03T12:00:00Z'));
  const screenshots = 'screenshots';
  if (info.project.name === 'chromium' && !existsSync(screenshots)) mkdirSync(screenshots, { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  if (info.project.name === 'chromium') await page.screenshot({ path: `${screenshots}/01-title.png` });

  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.getByTestId('first-move')).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/lesson|field notes/i);
  const before = await state(page);
  await page.clock.runFor(160);
  expect((await state(page)).run?.tick).toBe(before.run?.tick);
  if (info.project.name === 'chromium') await page.screenshot({ path: `${screenshots}/02-onboarding.png` });

  await gesture(page);
  await expect(page.getByTestId('first-move')).toBeHidden();
  for (let n = 0; n < 80 && ((await state(page)).run?.bestCatchCombo ?? 0) < 2; n++) {
    const run = (await state(page)).run!;
    const next = decision(run).target;
    const box = await page.getByTestId('game-board').boundingBox();
    if (!box) throw Error('Abyss board was not measurable');
    await page.mouse.move(box.x + Math.max(0.04, Math.min(0.96, next)) * box.width, box.y + box.height * 0.55);
    await page.clock.runFor(100);
  }
  await expect.poll(async () => (await state(page)).run?.bestCatchCombo ?? 0).toBeGreaterThanOrEqual(2);
  if (info.project.name === 'chromium') await page.screenshot({ path: `${screenshots}/03-gameplay.png` });

  await page.evaluate(() => localStorage.clear());
  await loadRun(page);
  await page.goto('/');
  await page.getByTestId('continue').tap();
  const lost = await drive(page, true);
  expect(lost.phase).toBe('lost');
  await expect(page.getByTestId('retry')).toBeVisible();
  if (info.project.name === 'chromium') await page.screenshot({ path: `${screenshots}/04-gameover.png` });
  const retryStarted = performance.now();
  await page.getByTestId('retry').tap();
  await expect.poll(async () => (await state(page)).run?.phase).toBe('descent');
  const retryMs = performance.now() - retryStarted;
  expect(retryMs).toBeLessThan(1500);
  if (info.project.name === 'chromium')
    writeFileSync(
      `${screenshots}/verification.json`,
      JSON.stringify({ viewport: '440x956', touch: true, retryMs: Number(retryMs.toFixed(1)), screenshots: 4 }, null, 2),
    );
  expect(errors).toEqual([]);
});

test('440x956 touch screen uses the locked five-color system and keeps the controls reachable', async ({
  page,
}) => {
  await page.goto('/');
  const tokens = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return ['--bg', '--surface', '--ink-primary', '--accent', '--alert'].map((name) =>
      root.getPropertyValue(name).trim().toLowerCase(),
    );
  });
  expect(tokens).toEqual(['#071622', '#0f273a', '#e2eef4', '#e09f3e', '#ff4d4d']);
  const titleBoxes = await page.evaluate(() => {
    const box = (selector: string) => {
      const rect = document.querySelector(selector)!.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom };
    };
    return { wordmark: box('.wordmark'), sphere: box('.bathysphere'), map: box('.voyage-map'), footer: box('footer') };
  });
  expect(titleBoxes.sphere.top).toBeGreaterThanOrEqual(titleBoxes.wordmark.bottom);
  expect(titleBoxes.sphere.bottom).toBeLessThanOrEqual(titleBoxes.map.top);
  expect(titleBoxes.footer.bottom).toBeLessThanOrEqual(956);
  const grammar = await page.evaluate(() => {
    const chart = document.createElement('div');
    chart.className = 'chart-wrap';
    document.body.append(chart);
    const gauge = document.createElement('div');
    gauge.className = 'tension';
    document.body.append(gauge);
    const result = {
      chartRadius: getComputedStyle(chart).borderRadius,
      chartBorder: getComputedStyle(chart).borderTopWidth,
      gaugeRadius: getComputedStyle(gauge).borderRadius,
      font: getComputedStyle(document.documentElement).fontFamily,
    };
    chart.remove();
    gauge.remove();
    return result;
  });
  expect(grammar.chartRadius).toBe('8px');
  expect(grammar.chartBorder).toBe('2px');
  expect(grammar.gaugeRadius).toBe('999px');
  expect(grammar.font).toContain('system-ui');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(440);
  await page.getByTestId('new-game').tap();
  const board = page.getByTestId('game-board');
  const guide = page.getByTestId('first-move');
  await expect(guide).toBeVisible();
  const boardBox = await board.boundingBox();
  const guideBox = await guide.boundingBox();
  expect(boardBox).not.toBeNull();
  expect(guideBox).not.toBeNull();
  expect(guideBox!.x).toBeGreaterThanOrEqual(boardBox!.x);
  expect(guideBox!.y).toBeGreaterThanOrEqual(boardBox!.y);
  await gesture(page);
  const reel = await page.getByTestId('reel').boundingBox();
  expect(reel!.height).toBeGreaterThanOrEqual(64);
  expect(reel!.y + reel!.height).toBeLessThanOrEqual(956);
});

test('the first highlighted target is catchable with a real touch tap', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-03T11:59:55Z') });
  await page.clock.pauseAt(new Date('2026-12-03T12:00:00Z'));
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  const board = page.getByTestId('game-board');
  const guide = page.getByTestId('first-move');
  const boardBox = await board.boundingBox();
  const guideBox = await guide.boundingBox();
  if (!boardBox || !guideBox) throw Error('First target was not measurable');
  const before = await state(page);
  await page.mouse.move(boardBox.x + boardBox.width / 2, boardBox.y + boardBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(guideBox.x + guideBox.width / 2, guideBox.y + guideBox.height / 2);
  await expect(page.locator('#preview')).toHaveJSProperty('hidden', false);
  expect(await page.locator('#app').getAttribute('data-pressed')).toBe('true');
  expect((await state(page)).run?.tick).toBe(before.run?.tick);
  expect((await state(page)).run?.target).toBe(before.run?.target);
  if (page.context().browser()?.browserType().name() === 'chromium')
    await page.screenshot({ path: 'screenshots/05-preview.png' });
  // A second finger can release or cancel without owning the guide.
  const projected = await page.locator('#preview').getAttribute('data-target');
  await board.dispatchEvent('pointermove', { pointerId: 17, isPrimary: false, clientX: 0 });
  await board.dispatchEvent('pointerup', { pointerId: 17, isPrimary: false });
  await board.dispatchEvent('pointercancel', { pointerId: 17, isPrimary: false });
  expect(await page.locator('#preview').getAttribute('data-target')).toBe(projected);
  expect(await page.locator('#app').getAttribute('data-pressed')).toBe('true');
  expect((await state(page)).run).toEqual(before.run);
  await board.dispatchEvent('pointercancel', { pointerId: 1 });
  await page.mouse.up();
  await expect(guide).toBeVisible();
  expect(await page.locator('#app').getAttribute('data-pressed')).toBe('false');
  expect((await state(page)).run?.tick).toBe(before.run?.tick);
  await board.tap({
    position: {
      x: guideBox.x + guideBox.width / 2 - boardBox.x,
      y: guideBox.y + guideBox.height / 2 - boardBox.y,
    },
  });
  await page.clock.runFor(1600);
  await expect.poll(async () => (await state(page)).run?.catches.length ?? 0).toBeGreaterThan(0);
});

test('daily retry retains the standard rig even when the dock owns equipment', async ({ page }) => {
  const save = fallback();
  save.seen = true;
  save.rigs = [0];
  save.loadout = [0];
  await page.addInitScript(
    ({ saved }) => localStorage.setItem('brine-brass-save', JSON.stringify(saved)),
    { saved: save },
  );
  await page.goto('/');
  await page.locator('[data-action="daily"]').tap();
  expect((await state(page)).run?.gear).toEqual(modifiers([]));
  await page.getByTestId('pause').tap();
  await page.getByTestId('restart').tap();
  expect((await state(page)).run?.gear).toEqual(modifiers([]));
});
