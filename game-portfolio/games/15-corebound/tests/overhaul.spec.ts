import { test, expect, type Page } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { aim, createGame, launch, rebuild, step, type GameState } from '../src/game';
const state = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __coreboundState: () => GameState }).__coreboundState(),
  );
async function tapTarget(page: Page, x: number, y: number) {
  const box = (await page.getByTestId('game-board').boundingBox())!;
  await page.touchscreen.tap(box.x + (x / 420) * box.width, box.y + (y / 700) * box.height);
}
async function idle(page: Page) {
  await expect.poll(async () => (await state(page)).status, { timeout: 10000 }).not.toBe('flight');
}
function comboTarget(initial: GameState) {
  let best: { x: number; y: number; score: number } | undefined;
  for (let x = 20; x <= 400; x += 20) {
    for (const y of [60, 200, 340, 480, 560]) {
      const trial = structuredClone(initial);
      rebuild(trial);
      const shot = aim(trial, x, y);
      launch(trial, shot.angle, shot.power, true);
      step(trial, 240);
      const score = trial.combo - (trial.status === 'won' ? 100 : 0);
      if (!best || score > best.score) best = { x, y, score };
    }
  }
  expect(best!.score, 'a legal touch route must shear a supported shelf').toBeGreaterThan(1);
  return best!;
}
function missAngle(initial: GameState) {
  for (let x = 25; x < 400; x += 16) {
    const g = structuredClone(initial);
    rebuild(g);
    const angle = Math.atan2(60 - 648, x - 210);
    while (g.status === 'aim' || g.status === 'flight') {
      if (g.status === 'aim') launch(g, angle, 13);
      else step(g, 240);
    }
    if (g.status === 'lost') return x;
  }
  throw Error('A repeated bad angle must remain losable');
}
test('mobile overhaul: visual onboarding, touch combo, earned loss and instant retry', async ({
  page,
}, info) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await mkdir('screenshots', { recursive: true });
  const shot = async (name: string) => {
    if (info.project.name === 'chromium')
      await page.screenshot({ path: `screenshots/${name}.png` });
    else await page.screenshot({ path: `evidence/webkit-${name}.png` });
  };
  await page.goto('/');
  await page.evaluate(() => {
    document.addEventListener('pointerdown', (e) => {
      (window as unknown as { lastPointerType: string }).lastPointerType = e.pointerType;
    });
  });
  await shot('01-title');
  await page.getByTestId('new-game').tap();
  expect(
    await page.evaluate(() => (window as unknown as { lastPointerType: string }).lastPointerType),
  ).toBe('touch');
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.getByTestId('tutorial-start')).toHaveCount(0);
  expect((await state(page)).shots).toBe(0);
  await shot('02-onboarding');
  const layout = await page.evaluate(() => {
    const box = document.querySelector('canvas')!.getBoundingClientRect();
    return {
      ratio: box.height / innerHeight,
      scroll: document.documentElement.scrollHeight,
      height: innerHeight,
      width: document.documentElement.scrollWidth,
      viewport: innerWidth,
      buttons: [...document.querySelectorAll('button')].map((e) => ({
        width: e.getBoundingClientRect().width,
        height: e.getBoundingClientRect().height,
        bottom: e.getBoundingClientRect().bottom,
      })),
      css: ['--bg', '--surface', '--ink', '--accent', '--alert'].map((p) =>
        getComputedStyle(document.documentElement).getPropertyValue(p).trim(),
      ),
      rim: getComputedStyle(document.querySelector('.cavern')!).borderTopColor,
      radius: getComputedStyle(document.querySelector('.cavern')!).borderRadius,
      shadow: getComputedStyle(document.querySelector('.cavern')!).boxShadow,
    };
  });
  expect(layout.css).toEqual(['#1a1118', '#2b1d28', '#fff1e8', '#29adff', '#ff6b2b']);
  expect(layout.rim).toBe('rgb(73, 51, 68)');
  expect(layout.radius).toBe('8px');
  expect(layout.shadow).toContain('inset');
  expect(layout.ratio).toBeGreaterThan(0.74);
  expect(layout.ratio).toBeLessThan(0.82);
  expect(layout.scroll).toBeLessThanOrEqual(layout.height + 1);
  expect(layout.width).toBeLessThanOrEqual(layout.viewport);
  for (const b of layout.buttons) {
    expect(b.width).toBeGreaterThanOrEqual(44);
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(b.bottom).toBeLessThanOrEqual(956);
  }
  // A real touchscreen shot into an ore shelf, not state mutation, creates the combo.
  await page.getByTestId('overdrive').tap();
  await expect(page.getByTestId('overdrive')).toHaveAttribute('aria-pressed', 'true');
  const target = comboTarget(await state(page));
  await tapTarget(page, target.x, target.y);
  const shotAim = aim(createGame(), target.x, target.y);
  await expect(page.locator('[data-stat=power]')).toHaveText(
    `${Math.round((shotAim.power / 13) * 100)}%`,
  );
  await expect.poll(async () => (await state(page)).combo).toBeGreaterThan(1);
  expect((await state(page)).overdrive).toBe(true);
  expect((await state(page)).volley).toBe(2);
  await expect(page.getByTestId('combo')).toBeVisible();
  await shot('03-gameplay');
  await idle(page);
  if ((await state(page)).status === 'won') {
    await page.getByTestId('next-sector').tap();
  } else {
    await page.getByTestId('pause').tap();
    await page.getByTestId('restart').tap();
  }
  const x = missAngle(await state(page));
  for (let i = 0; i < 8 && (await state(page)).status === 'aim'; i++) {
    await tapTarget(page, x, 60);
    await idle(page);
  }
  expect((await state(page)).status).toBe('lost');
  await expect(page.getByTestId('retry')).toBeVisible();
  await shot('04-gameover');
  await page.evaluate(() => {
    (window as unknown as { retryAt: number }).retryAt = performance.now();
  });
  await page.getByTestId('retry').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  const delay = await page.evaluate(
    () => performance.now() - (window as unknown as { retryAt: number }).retryAt,
  );
  expect(delay).toBeLessThan(300);
  await mkdir('evidence', { recursive: true });
  await writeFile(
    `evidence/${info.project.name}-overhaul.json`,
    JSON.stringify(
      { viewport: { width: 440, height: 956 }, touchPointerVerified: true, retryMs: delay, layout },
      null,
      2,
    ),
  );
  expect((await state(page)).shots).toBe(0);
  expect(errors).toEqual([]);
});
test('the first highlighted core is a playable touch target and clear bonus persists', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  const core = (await state(page)).blocks.find((b) => b.core)!;
  await tapTarget(page, core.x, core.y);
  await expect(page.getByTestId('next-sector')).toBeVisible();
  const won = await state(page);
  expect(won.status).toBe('won');
  expect(won.stageBonus).toBeGreaterThan(0);
  expect(won.bank).toBe(won.crystals + won.stageBonus);
  await page.reload();
  await page.getByTestId('continue').tap();
  await expect(page.getByTestId('next-sector')).toBeVisible();
  await page.getByTestId('next-sector').tap();
  expect((await state(page)).sector).toBe(1);
  expect((await state(page)).bank).toBe(won.bank);
});
test('authored visuals use only the assigned palette and explicit rim/shadow exceptions', async () => {
  const allowed = new Set(['#1a1118', '#2b1d28', '#fff1e8', '#29adff', '#ff6b2b', '#493344']);
  for (const file of [
    'src/art.ts',
    'src/main.ts',
    'src/style.css',
    'src/content.ts',
    'src/platform.ts',
    'public/icon.svg',
  ]) {
    const source = await readFile(file, 'utf8');
    const colors = source.match(/#[0-9a-f]{6}\b/gi) ?? [];
    for (const color of colors)
      expect(allowed.has(color.toLowerCase()), `${file}: ${color}`).toBe(true);
  }
  expect(createGame().stageModifier).toBe('quiet');
});
