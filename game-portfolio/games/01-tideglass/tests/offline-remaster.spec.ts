import { test, expect, type Page } from './muted-browser';
import { createServer, type Server } from 'node:http';
import { createHash } from 'node:crypto';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { makeChart, turn, type Chart } from '../src/game';
import { solveVisible } from './solver';

// Exercise the real aggregate finalizer while keeping its output and test server isolated.
let server: Server;
let staging: string;
let origin: string;
const received = new Map<string, number>();
const mime: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.ogg': 'audio/ogg',
};

test.beforeAll(async () => {
  staging = await mkdtemp(join(tmpdir(), 'tideglass-arcade-'));
  const directory = join(staging, 'games/tideglass');
  await cp(resolve('dist'), directory, { recursive: true });
  const arcade = resolve('../../arcade');
  const [template, navigation, updates, headers] = await Promise.all([
    readFile(join(arcade, 'game-service-worker.js'), 'utf8'),
    readFile(join(arcade, 'game-navigation.js'), 'utf8'),
    readFile(join(arcade, 'public/updates.js'), 'utf8'),
    readFile(join(directory, '_headers'), 'utf8'),
  ]);
  const { finalizeGame } = await import('../../../tools/arcade-build.mjs');
  await finalizeGame(directory, { slug: '01-tideglass' }, template, navigation, updates);
  const csp = headers
    .split('\n')
    .find((line) => line.trim().startsWith('Content-Security-Policy:'))!
    .trim()
    .slice('Content-Security-Policy:'.length)
    .trim();
  server = createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url!, 'http://localhost').pathname;
      if (!pathname.startsWith('/games/tideglass/')) return void res.writeHead(404).end();
      const relative = decodeURIComponent(pathname.slice('/games/tideglass/'.length));
      const file = resolve(directory, relative || 'index.html');
      if (!file.startsWith(directory + '/')) return void res.writeHead(403).end();
      const data = await readFile(file);
      received.set(pathname, (received.get(pathname) ?? 0) + data.length);
      res.writeHead(200, {
        'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
        'Content-Security-Policy': csp,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Fixture server unavailable');
  origin = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  if (server) await new Promise<void>((done) => server.close(() => done()));
  if (staging) await rm(staging, { recursive: true, force: true });
});

const save = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('tideglass-save')!));
async function profile(page: Page, unlocked = 0) {
  await page.addInitScript((level) => {
    if (localStorage.getItem('tideglass-save')) return;
    localStorage.setItem(
      'tideglass-save',
      JSON.stringify({
        version: 4,
        unlocked: level,
        medals: Array(60).fill(0),
        records: Array(60).fill(0),
        current: null,
        settings: { music: false, sfx: false, reducedMotion: true },
        voyages: 0,
        touched: true,
      }),
    );
  }, unlocked);
}

// This is a true sequential voyage. Each next chart is unlocked by the preceding win.
test('assembled subpath installs and completes the full campaign offline', async ({
  page,
  context,
}, info) => {
  test.setTimeout(1_200_000);
  await profile(page);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.exposeFunction('recordGameCsp', (directive: string) =>
    errors.push('CSP ' + directive),
  );
  await page.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (event) => {
      (window as unknown as { recordGameCsp: (s: string) => void }).recordGameCsp(
        event.violatedDirective,
      );
    }),
  );
  received.clear();
  await page.goto(`${origin}/games/tideglass/`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const scope = await page.evaluate(
    async () => (await navigator.serviceWorker.getRegistration())!.scope,
  );
  expect(scope).toBe(`${origin}/games/tideglass/`);
  const manifest = await page.evaluate(async () =>
    fetch('./manifest.webmanifest').then((r) => r.json()),
  );
  expect(manifest.id).toBe('/games/tideglass/');
  expect(manifest.scope).toBe('./');
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const cache = await caches.open(
      names.find((name) => name.startsWith('small-worlds-01-tideglass-'))!,
    );
    return (await cache.keys()).map((request) => new URL(request.url).pathname);
  });
  expect(cached).toContain('/games/tideglass/audio/harbour-music.ogg');
  expect(cached.every((path) => path.startsWith('/games/tideglass/'))).toBe(true);
  const transferBytes = [...received.values()].reduce((sum, bytes) => sum + bytes, 0);
  console.log(
    `${info.project.name} local uncompressed bytes through offline-ready: ${transferBytes}`,
  );
  await context.setOffline(true);
  await page.reload();
  await page.getByTestId('new-game').tap();
  for (let level = 0; level < 60; level++) {
    let chart = makeChart(level);
    const moves = solveVisible(chart).moves;
    expect(moves, `no solution found for chart ${level + 1}`).not.toBeNull();
    for (const index of moves!) {
      if (chart.status !== 'playing') break;
      await page.locator(`[data-tile="${index}"]`).tap();
      chart = turn(chart, index);
    }
    await expect(page.getByRole('dialog')).toContainText('Beautifully connected');
    const currentSave = await save(page);
    expect(currentSave.current).toEqual(chart);
    expect(currentSave.unlocked).toBe(Math.min(59, level + 1));
    expect(currentSave.medals[level]).toBeGreaterThan(0);
    if (level < 59) await page.locator('[data-action=next]').tap();
    if (level === 29) {
      await page.reload();
      await page.getByTestId('continue').tap();
      expect((await save(page)).current.level).toBe(30);
    }
  }
  expect((await save(page)).medals.every((medal: number) => medal > 0)).toBe(true);
  expect(errors).toEqual([]);
  await context.setOffline(false);
});

// Generated from the unchanged pre-remaster game.ts at repository revision 9489375.
// Each digest describes the entire Chart after the corresponding visible input.
const baselineLogs = {
  daily: [
    '0e36191199dbdad5cbeb2261d14f2e61fa97b01ce8a3ec32acc716e40cf46240',
    '7ff5216a10495f8dd14a0340e4fa3f92959a75957cd8cb55d19117eb276364f3',
    'e055b02bfe8190c153622db26f9f54f4e9908c0c5f78e234d336937640a56901',
    '55d1503824cb2f16c3d7ae088d9d7b268ae681c4afb2ff7a319eb19769da0eeb',
  ],
  remix: [
    'd51d3f9e25a14d837d15466c908e23d0aedab01c1a05c4b395f401323b79faf5',
    'c20a0be45e3ab474a83ef74612427f40d1d2082790612746319b18660760bc46',
    '18ff7996b190a82e496f51698348a81dadaad0514a2fba063021e6c04d9cc629',
    '99b85a1cd723378554e4c7fc52f399a898c4a026d91a564a0d943b22fe4e3028',
  ],
};
for (const mode of ['daily', 'remix'] as const) {
  test(`assembled ${mode} actions preserve deterministic chart state`, async ({ page }) => {
    await profile(page, 12);
    await page.clock.setFixedTime(new Date('2026-12-11T12:00:00'));
    await page.goto(`${origin}/games/tideglass/`);
    await page.locator('[data-action=atlas]').tap();
    await page.locator(`[data-action=${mode}]`).tap();
    // Daily uses the local calendar date. A fresh Remix starts with voyages = 0.
    let expected: Chart = makeChart(12, mode === 'daily' ? 20261211 : 7013, true);
    expect((await save(page)).current).toEqual(expected);
    const actions = [0, 1, 2, 3];
    for (const [step, index] of actions.entries()) {
      if (expected.status !== 'playing') break;
      await page.locator(`[data-tile="${index}"]`).tap();
      expected = turn(expected, index);
      const current = (await save(page)).current;
      expect(current).toEqual(expected);
      expect(createHash('sha256').update(JSON.stringify(current)).digest('hex')).toBe(
        baselineLogs[mode][step],
      );
    }
  });
}
