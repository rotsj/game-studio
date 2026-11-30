import { test, expect, type Page } from '@playwright/test';
import { STAGES } from '../src/rules';
import type { Save } from '../src/session';
import { choose, chains } from './helpers/policy';
type Snap = { view: string; paused: boolean; save: Save; status: string };
const snap = (p: Page) =>
  p.evaluate(() => (window as unknown as { __choir: { state: () => Snap } }).__choir.state());
async function start(p: Page) {
  await p.goto('/');
  await p.locator('[data-a=new]').tap();
  for (let i = 0; i < 3; i++) await p.locator(`[data-lesson="${i}"]`).tap();
  await p.locator('[data-a=start]').tap();
}
async function turn(p: Page, naive = false) {
  const a = (await snap(p)).save.active!;
  const path = naive
    ? chains(a.cells)[0]
    : choose(STAGES[a.stage], a.cells, a.objectives, a.turns, a.loadout);
  expect(path?.length).toBeGreaterThan(1);
  for (const i of path) await p.locator(`[data-cell="${i}"]`).tap();
  await p.locator('[data-a=commit]').tap();
}
async function finish(p: Page) {
  for (let n = 0; n < 40 && (await snap(p)).status === 'playing'; n++) await turn(p);
  expect((await snap(p)).status).toBe('won');
}
test('all 72 career verses, earned relics, final ending and replay through normal touch input', async ({
  page,
}) => {
  test.setTimeout(900000);
  await start(page);
  for (let id = 0; id < 72; id++) {
    expect((await snap(page)).save.active!.stage).toBe(id);
    await finish(page);
    await page.locator('[data-a=claim]').tap();
  }
  const s = await snap(page);
  expect(s.view).toBe('career-result');
  expect(s.save.stars).toHaveLength(72);
  expect(s.save.relics).toEqual(['chorister', 'spark', 'candle', 'ward']);
  expect(s.save.bestTurns.every((n) => n > 0)).toBe(true);
  await page.locator('[data-a=home]').tap();
  await page.locator('[data-a=relics]').tap();
  for (const r of ['spark', 'candle', 'ward']) await page.locator(`[data-r=${r}]`).tap();
  expect((await snap(page)).save.equipped).toEqual(['chorister', 'spark', 'candle']);
  await page.reload();
  await page.locator('[data-a=map]').tap();
  await page.locator('[data-stage="71"]').tap();
  await finish(page);
  await page.locator('[data-a=claim]').tap();
  expect((await snap(page)).save.stars).toHaveLength(72);
  expect((await snap(page)).save.wins).toBe(73);
});
test('daily completes four dated verses without unlocking the career', async ({ page }) => {
  test.setTimeout(120000);
  await page.clock.setFixedTime(new Date('2026-11-30T12:00:00Z'));
  await page.goto('/');
  await page.locator('[data-a=daily]').tap();
  const first = (await snap(page)).save.active!;
  await turn(page);
  const state = (await snap(page)).save.active;
  await page.reload();
  await page.locator('[data-a=continue]').tap();
  expect((await snap(page)).save.active).toEqual(state);
  await page.clock.setFixedTime(new Date('2026-12-01T12:00:00Z'));
  for (let i = 0; i < 4; i++) {
    expect((await snap(page)).save.active!.index).toBe(i);
    await finish(page);
    await page.locator('[data-a=claim]').tap();
  }
  const s = await snap(page);
  expect(s.view).toBe('daily-result');
  expect(s.save.unlocked).toBe(0);
  expect(s.save.stars).toEqual([]);
  expect(s.save.dailyBest[first.day]).toBeGreaterThan(0);
});
test('endless earns a chain then loss and retry reset the chain', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/');
  await page.locator('[data-a=endless]').tap();
  await finish(page);
  await page.locator('[data-a=claim]').tap();
  expect((await snap(page)).save.active!.chain).toBe(1);
  for (let n = 0; n < 40 && (await snap(page)).status === 'playing'; n++) await turn(page, true);
  expect((await snap(page)).status).toBe('lost');
  await page.locator('[data-a=retry]').first().tap();
  expect((await snap(page)).save.active).toMatchObject({ chain: 0, turns: 0, stage: 0 });
  expect((await snap(page)).save.bestChain).toBe(1);
});
test('selected path, board, pause, background and settings survive exactly', async ({ page }) => {
  await start(page);
  await turn(page);
  const a = (await snap(page)).save.active!;
  const p = choose(STAGES[a.stage], a.cells, a.objectives, a.turns, a.loadout);
  await page.locator(`[data-cell="${p[0]}"]`).tap();
  const saved = (await snap(page)).save.active;
  await page.locator('[data-a=pause]').tap();
  await page.reload();
  await page.locator('[data-a=continue]').tap();
  expect((await snap(page)).save.active).toEqual(saved);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect((await snap(page)).paused).toBe(true);
  await page.locator('[data-a=resume]').tap();
  await page.locator('[data-a=home]').tap();
  await page.locator('[data-a=settings]').tap();
  for (const k of ['audio', 'music', 'reduced']) await page.locator(`[data-t=${k}]`).tap();
  await page.reload();
  expect((await snap(page)).save).toMatchObject({ audio: false, music: false, reduced: true });
});
