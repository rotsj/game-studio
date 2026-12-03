import { test, expect, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { STAGES, solve, type Board } from '../src/rules';

type State = {
  view: string;
  firstTouch: boolean;
  preview?: unknown;
  retryMs: number;
  save: { active: { board: Board; stage: number }; music: boolean; sfx: boolean };
};
const state = (p: Page) =>
  p.evaluate(() =>
    (window as unknown as { __junction: { state: () => State } }).__junction.state(),
  );
const step = (p: Page) => p.locator('.actions [data-a=dispatch]');
async function begin(p: Page) {
  await p.goto('/');
  await p.locator('[data-a=new]').tap();
}

test('four required mobile captures, strict LUT, visible first move, combo, failure and instant retry', async ({
  page,
}, info) => {
  mkdirSync('screenshots', { recursive: true });
  mkdirSync('evidence', { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name: string) => {
    await page.screenshot({
      path: `screenshots/${info.project.name === 'chromium' ? '' : 'webkit-'}${name}.png`,
      animations: 'disabled',
    });
  };
  await page.goto('/');
  expect(info.project.use.hasTouch).toBe(true);
  await page.evaluate(() =>
    document.addEventListener(
      'pointerdown',
      (e) => {
        document.documentElement.dataset.lastPointer = e.pointerType;
      },
      { capture: true },
    ),
  );
  await shot('01-title');
  await page.locator('[data-a=new]').tap();
  expect(await page.evaluate(() => document.documentElement.dataset.lastPointer)).toBe('touch');
  await expect(page.locator('.ghost-hand')).toBeVisible();
  await expect(page.locator('.target-pulse')).toBeVisible();
  await expect(page.locator('.live-state')).toHaveText('');
  expect((await state(page)).save.active.board.moves).toBe(0);
  await shot('02-onboarding');
  await page.locator('.station-target').tap();
  expect((await state(page)).save.active.board.node).toBe('j0');
  await expect(page.locator('.ghost-hand')).toHaveCount(0);
  await expect(page.locator('.junction-switch')).toBeEnabled();
  await step(page).tap();
  await step(page).tap();
  expect((await state(page)).save.active.board.combo).toBe(3);
  await expect(page.getByTestId('combo')).toHaveText('×3');
  await shot('03-gameplay');
  const palette = await page.evaluate(() => {
    const allowed = new Set([
      'rgb(250, 250, 247)',
      'rgb(236, 236, 230)',
      'rgb(18, 18, 18)',
      'rgb(0, 102, 204)',
      'rgb(238, 53, 46)',
      'rgba(0, 0, 0, 0)',
      'none',
    ]);
    const bad: string[] = [];
    for (const el of document.querySelectorAll('main, main *')) {
      const s = getComputedStyle(el);
      for (const k of ['color', 'backgroundColor', 'borderTopColor', 'fill', 'stroke'] as const) {
        if (
          ((k !== 'fill' && k !== 'stroke') || el instanceof SVGElement) &&
          s[k] &&
          !allowed.has(s[k])
        )
          bad.push(`${el.tagName}.${el.getAttribute('class')}:${k}=${s[k]}`);
      }
      if (s.boxShadow !== 'none') bad.push(`shadow:${s.boxShadow}`);
    }
    return [...new Set(bad)];
  });
  expect(palette).toEqual([]);
  const layout = await page.locator('button').evaluateAll((ns) =>
    ns
      .filter((n) => n.getBoundingClientRect().width > 0)
      .map((n) => {
        const r = n.getBoundingClientRect();
        return { w: r.width, h: r.height, b: r.bottom, x: r.x, right: r.right };
      }),
  );
  expect(
    layout.every((r) => r.w >= 44 && r.h >= 44 && r.b <= 956 && r.x >= 0 && r.right <= 440),
  ).toBe(true);
  for (let i = 0; i < 30 && !(await state(page)).save.active.board.failure; i++)
    await page.locator('[data-a=wait]').tap();
  await expect(page.getByRole('dialog')).toBeVisible();
  await shot('04-gameover');
  await page.locator('[data-a=retry]').tap();
  await expect.poll(async () => (await state(page)).retryMs).toBeGreaterThan(0);
  const retryMs = (await state(page)).retryMs;
  expect(retryMs).toBeLessThan(300);
  expect((await state(page)).save.active.board.moves).toBe(0);
  writeFileSync(
    `evidence/${info.project.name}-overhaul.json`,
    JSON.stringify(
      { viewport: { width: 440, height: 956 }, touch: true, retryMs, palette, layout, errors },
      null,
      2,
    ),
  );
  expect(errors).toEqual([]);
});

test('hold previews without committing, drag-out cancels and release commits exactly once', async ({
  page,
}) => {
  await begin(page);
  const box = (await step(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.locator('.ghost-train')).toBeVisible();
  expect((await state(page)).save.active.board.moves).toBe(0);
  expect((await state(page)).firstTouch).toBe(false);
  await expect(step(page)).toHaveClass(/pressed/);
  await page.mouse.move(5, 5);
  await page.mouse.up();
  expect((await state(page)).save.active.board.moves).toBe(0);
  await expect(page.locator('.ghost-train')).toHaveCount(0);
  await step(page).tap();
  expect((await state(page)).save.active.board.moves).toBe(1);
  const lever = page.locator('.junction-switch');
  const old = (await state(page)).save.active.board.levers[0];
  const l = (await lever.boundingBox())!;
  await page.mouse.move(l.x + l.width / 2, l.y + l.height / 2);
  await page.mouse.down();
  expect((await state(page)).save.active.board.levers[0]).toBe(old);
  await page.mouse.up();
  expect((await state(page)).save.active.board.levers[0]).toBe(1 - old);
  expect((await state(page)).save.active.board.moves).toBe(1);
});

test('first route pays out bonus, advances service and retains career record after reload', async ({
  page,
}) => {
  await begin(page);
  for (const a of solve(STAGES[0]))
    await page
      .locator(a.kind === 'toggle' ? `[data-l="${a.lever}"]` : `.actions [data-a=${a.kind}]`)
      .tap();
  expect((await state(page)).save.active.board.won).toBe(true);
  expect((await state(page)).save.active.board.bonus).toBeGreaterThan(0);
  await expect(page.locator('[data-settlement-score]')).toHaveText(
    String((await state(page)).save.active.board.score),
  );
  await expect(page.locator('[data-settlement-bonus]')).toHaveText(
    '+' + (STAGES[0].limit - (await state(page)).save.active.board.moves) * 25,
  );
  await page.locator('[data-a=claim]').tap();
  expect((await state(page)).save.active.stage).toBe(1);
  await page.reload();
  await page.locator('[data-a=continue]').tap();
  expect((await state(page)).save.active.stage).toBe(1);
});

test('completed legacy save can be claimed without corrupting career progress', async ({
  page,
}) => {
  await begin(page);
  for (const a of solve(STAGES[0]))
    await page
      .locator(a.kind === 'toggle' ? `[data-l="${a.lever}"]` : `.actions [data-a=${a.kind}]`)
      .tap();
  await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('junction-bloom-save')!);
    delete save.scores;
    for (const key of ['score', 'combo', 'peakCombo', 'bonus', 'bonusStops'])
      delete save.active.board[key];
    localStorage.setItem('junction-bloom-save', JSON.stringify(save));
  });
  await page.reload();
  await page.locator('[data-a=continue]').tap();
  await page.locator('[data-a=claim]').tap();
  await page.reload();
  await page.locator('[data-a=continue]').tap();
  expect((await state(page)).save.active.stage).toBe(1);
});
