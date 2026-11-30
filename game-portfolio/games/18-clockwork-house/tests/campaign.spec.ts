import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { campaignRoutes as routes, memoryRoutes as memories } from './routes';

// Long functional campaigns use one backing pixel per CSS pixel on software
// graphics CI. The separate smoke/layout/interaction suites still exercise 2×.
test.use({ deviceScaleFactor: process.env.CI ? 1 : 2 });

const rooms = JSON.parse(readFileSync('src/rooms.json', 'utf8'));
import {
  newGame,
  act,
  clone,
  keyOf,
  ACTIONS,
  type Action,
  type Room,
  type State,
} from '../src/rules';
const read = (p: Page) =>
  p.evaluate(() => JSON.parse(localStorage.getItem('clockwork-house-save')!));
async function begin(p: Page) {
  await p.getByTestId('new-game').click();
  if (await p.getByTestId('tutorial-start').count()) {
    await p.locator('[data-action="lesson"]').click();
    await p.getByTestId('tutorial-start').click();
  }
}
const ACTION_TIMEOUT_MS = 6000;
async function follow(p: Page, route: string[], label: string) {
  for (const [index, a] of route.entries()) {
    try {
      await p.locator(`[data-input="${a}"]`).click({ timeout: ACTION_TIMEOUT_MS });
    } catch (error) {
      throw new Error(
        `${label}: action ${index + 1}/${route.length} (${a}) did not complete within ${ACTION_TIMEOUT_MS}ms: ${error}`,
      );
    }
  }
}
function captureRoute(s: State): Action[] {
  const q: { s: State; route: Action[] }[] = [{ s, route: [] }],
    seen = new Set<string>();
  for (let i = 0; i < q.length && i < 6000; i++) {
    for (const a of ACTIONS) {
      const c = clone(q[i].s);
      if (!act(c, a, false)) continue;
      const route = [...q[i].route, a];
      if (c.status === 'lost') return route;
      if (c.status === 'won') continue;
      const k = keyOf(c);
      if (seen.has(k)) continue;
      seen.add(k);
      q.push({ s: c, route });
    }
  }
  throw Error('No genuine capture route found');
}
test('actual controls escapeall60rooms, persist campaign completion, then recover memories in three wings', async ({
  page,
}, info) => {
  // WebKit completes this genuine 60-room and workshop run in ~225 seconds
  // on Linux CI. Chromium needs additional headroom but every control action
  // is individually bounded, so a stalled button fails with room/action detail.
  test.setTimeout(420000);
  console.log(
    `[campaign] ${info.project.name} ${process.env.CI ? '1× software-rendered CI' : '2× local'}; all 60 rooms plus earned workshop memories`,
  );
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await begin(page);
  for (let id = 0; id < 60; id++) {
    if (id % 10 === 0)
      console.log(`[campaign] ${info.project.name} begins wing ${Math.floor(id / 10) + 1}`);
    await follow(page, routes[id].solution, `wing ${Math.floor(id / 10) + 1}, room ${id + 1}`);
    const saved = await read(page);
    expect(saved.run.room.id).toBe(id);
    expect(saved.run.status).toBe('won');
    expect(saved.run.key).toBe(true);
    expect(saved.run.turn).toBe(rooms[id].par);
    if ([9, 19, 29, 39, 49, 59].includes(id))
      await page.screenshot({
        path: `evidence/${info.project.name}-wing-${Math.floor(id / 10) + 1}.png`,
        fullPage: true,
      });
    if (id < 59) await page.getByTestId('next-room').click({ timeout: ACTION_TIMEOUT_MS });
    if (id % 10 === 9)
      console.log(`[campaign] ${info.project.name} completed wing ${Math.floor(id / 10) + 1}`);
  }
  expect((await read(page)).unlocked).toBe(59);
  expect((await read(page)).escapes).toBe(60);
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(page.getByText('The last door opens.', { exact: true })).toBeVisible();
  await page.getByTestId('pause').click();
  await page.locator('[data-action="home"]').click();
  for (const id of [0, 35, 59]) {
    await page.locator('[data-action="workshop"]').click();
    await page.locator(`[data-room="${id}"]`).click();
    await follow(page, memories[id].solution, `workshop room ${id + 1}`);
    const saved = await read(page);
    expect(saved.run.status).toBe('won');
    expect(saved.run.relic).toBe(true);
    expect(saved.run.mode).toBe('workshop');
    expect(saved.stars[id]).toBe(3);
    await page.getByTestId('pause').click();
    await page.locator('[data-action="home"]').click();
  }
  expect(errors).toEqual([]);
});
test('a real keeper capture can be rewound and a fresh room restarted without gifted progress', async ({
  page,
}) => {
  test.setTimeout(60000);
  let last: State | undefined;
  const stars: number[] = Array(60).fill(0),
    best: number[] = Array(60).fill(0);
  for (let id = 0; id < 20; id++) {
    last = newGame(rooms[id] as Room);
    for (const a of routes[id].solution) act(last, a as Action);
    expect(last.status).toBe('won');
    stars[id] = 2 + Number(last.relic);
    best[id] = last.turn;
  }
  const run = newGame(rooms[20] as Room);
  await page.goto('/');
  await page.evaluate(
    (save) => localStorage.setItem('clockwork-house-save', JSON.stringify(save)),
    {
      version: 1,
      run,
      stars,
      best,
      unlocked: 20,
      settings: { music: false, sfx: false, reducedMotion: true },
      seen: true,
      hints: 0,
      recorded: false,
      escapes: 20,
      falls: 0,
      daily: {},
    },
  );
  await page.reload();
  await page.getByTestId('continue').click();
  await follow(page, captureRoute(run), 'keeper capture');
  expect((await read(page)).run.status).toBe('lost');
  expect((await read(page)).falls).toBe(1);
  await page.getByTestId('undo').click();
  expect((await read(page)).run.status).toBe('active');
  expect((await read(page)).run.undos).toBe(1);
  await page.getByTestId('pause').click();
  await page.getByTestId('restart').click();
  expect((await read(page)).run.turn).toBe(0);
  expect((await read(page)).run.room.id).toBe(20);
});
test('daily rooms use a repeatable date selection and hints work from the current beat', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('[data-action="daily"]').click();
  await page.locator('[data-action="lesson"]').click();
  await page.getByTestId('tutorial-start').click();
  const before = await read(page);
  expect(before.run.mode).toBe('daily');
  await page.locator('[data-action="hint"]').click();
  await expect(page.locator('.hint')).toContainText('Try ', { timeout: 15000 });
  expect((await read(page)).hints).toBe(1);
  await page.reload();
  await page.getByTestId('continue').click();
  expect((await read(page)).run.room.id).toBe(before.run.room.id);
});
