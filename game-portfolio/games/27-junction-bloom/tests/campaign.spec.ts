import { test, expect, type Page } from '@playwright/test';
import { STAGES, solve, type Action } from '../src/rules';
type Snap = {
  view: string;
  paused: boolean;
  msg: string;
  save: {
    active?: {
      stage: number;
      mode: string;
      board: { failure?: string; moves: number };
      index: number;
      total: number;
      streak: number;
    };
    best: number[];
    daily: Record<string, number>;
    music: boolean;
    sfx: boolean;
    reduced: boolean;
    endlessBest: number;
  };
};
const snap = (p: Page) =>
  p.evaluate(() => (window as unknown as { __junction: { state: () => Snap } }).__junction.state());
async function onboarding(p: Page) {
  await p.goto('/');
  await p.locator('[data-a=new]').tap();
  await p.locator('[data-a=practice-dispatch]').tap();
  await p.locator('[data-a=practice-toggle]').tap();
  await p.locator('[data-a=start]').tap();
}
async function act(p: Page, a: Action) {
  if (a.kind === 'toggle') await p.locator(`[data-l="${a.lever}"]`).tap();
  else await p.locator(`[data-a=${a.kind}]`).tap();
}
test('all 48 legal graph policies complete through actual touch controls and reach the ending', async ({
  page,
}, info) => {
  test.setTimeout(300000);
  await onboarding(page);
  for (const s of STAGES) {
    if (s.id === 47)
      await page.screenshot({ path: `evidence/${info.project.name}-stage47.png`, fullPage: true });
    const actions = solve(s);
    expect(actions, `${s.title} solver route`).not.toEqual([]);
    for (const a of actions) {
      await act(page, a);
      const now = await snap(page);
      if (now.save.active?.board.failure) throw Error(`${s.title}: ${now.msg}`);
    }
    await expect(page.getByText('ROUTE COMPLETE')).toBeVisible();
    await page.locator('[data-a=claim]').tap();
    if (s.id < 47) expect((await snap(page)).save.active?.stage).toBe(s.id + 1);
  }
  await expect((await snap(page)).view).toBe('ending');
  expect((await snap(page)).save.best.every((n) => n > 0)).toBe(true);
});
test('four UTC daily sheets survive reload and midnight without career records', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.clock.setFixedTime(new Date('2026-11-30T12:00:00Z'));
  await page.goto('/');
  await page.locator('[data-a=daily]').tap();
  let total = 0;
  for (let i = 0; i < 4; i++) {
    const stageId = (await snap(page)).save.active!.stage;
    for (const a of solve(STAGES[stageId])) await act(page, a);
    total += (await snap(page)).save.active!.board.moves;
    await page.locator('[data-a=claim]').tap();
    if (i === 0) {
      await page.reload();
      await page.locator('[data-a=continue]').tap();
      await page.clock.setFixedTime(new Date('2026-12-01T12:00:00Z'));
    }
  }
  const s = await snap(page);
  expect(s.save.daily['2026-11-30']).toBe(total);
  expect(s.save.best.every((n) => n === 0)).toBe(true);
});
test('active board persists exactly, background pauses, and settings persist', async ({ page }) => {
  await onboarding(page);
  const first = solve(STAGES[0])[0];
  await act(page, first);
  const before = (await snap(page)).save.active;
  await page.locator('[data-a=pause]').tap();
  await page.reload();
  await page.locator('[data-a=continue]').tap();
  expect((await snap(page)).save.active).toEqual(before);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect((await snap(page)).paused).toBe(true);
  await page.locator('[data-a=resume]').tap();
  await page.locator('[data-a=home]').tap();
  await page.locator('[data-a=settings]').tap();
  for (const key of ['music', 'sfx', 'reduced']) await page.locator(`[data-t=${key}]`).tap();
  await page.reload();
  const s = await snap(page);
  expect(s.save).toMatchObject({ music: false, sfx: false, reduced: true });
});
test('endless records a win, then a real failure resets its streak on retry', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/');
  await page.locator('[data-a=endless]').tap();
  const id = (await snap(page)).save.active!.stage;
  for (const a of solve(STAGES[id])) await act(page, a);
  await page.locator('[data-a=claim]').tap();
  expect((await snap(page)).save.active?.streak).toBe(1);
  for (let i = 0; i < 40; i++) {
    if ((await snap(page)).save.active?.board.failure) break;
    await page.locator('[data-a=wait]').tap();
  }
  await expect(page.getByText('SIGNAL HELD')).toBeVisible();
  await page.locator('[data-a=retry]').tap();
  const after = await snap(page);
  expect(after.save.active).toMatchObject({ mode: 'endless', streak: 0 });
  expect(after.save.endlessBest).toBe(1);
});
