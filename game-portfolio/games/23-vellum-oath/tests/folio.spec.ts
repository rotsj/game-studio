import { test, expect, type Page } from '@playwright/test';
import { createServer } from 'node:http';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, extname } from 'node:path';
import { finalizeGame } from '../../../tools/arcade-build.mjs';
import { CARDS, HOUSES, SCHOOLS } from '../src/content';
import { freshCareer, makeRun, type Run } from '../src/rules';
import { createVellumHost, type VellumAction } from '../src/sim/kernel';
import { choose } from './policy';

const slug = '23-vellum-oath',
  scope = '/games/vellum-oath/';
let url = '',
  dir = '',
  server: ReturnType<typeof createServer>;
const traffic: { path: string; bytes: number; completedAt: number }[] = [];
let throttle = false;
let withholdPlate = false;
let linkAvailableAt = 0;
const get = (page: Page) =>
  page.evaluate(() => (window as unknown as { __vellum: { state(): Run } }).__vellum.state());
const capture = async (page: Page, name: string) => {
  if (process.env.VELLUM_PROOFS) {
    await mkdir('evidence/folio', { recursive: true });
    await page.screenshot({ scale: 'css', path: 'evidence/folio/' + name + '.png' });
  }
};
async function restore(page: Page, save: object) {
  await page.goto(url);
  await page.evaluate(
    (s) => sessionStorage.setItem('vellum-verification', JSON.stringify(s)),
    save,
  );
  await page.addInitScript(() => {
    const staged = sessionStorage.getItem('vellum-verification');
    if (staged) {
      localStorage.setItem('vellum-oath-save', staged);
      sessionStorage.removeItem('vellum-verification');
    }
  });
  await page.reload();
  await page.getByTestId('continue').click();
}

test.beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'vellum-scope-'));
  const root = join(dir, scope);
  await cp('dist', root, { recursive: true });
  const sources = await Promise.all(
    ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map((p) =>
      readFile('../../arcade/' + p, 'utf8'),
    ),
  );
  await finalizeGame(root, { slug }, ...sources);
  const csp = (await readFile('public/_headers', 'utf8')).match(
    /Content-Security-Policy: (.*)/,
  )![1];
  const mime: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.woff': 'font/woff',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.m4a': 'audio/mp4',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.txt': 'text/plain',
  };
  server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname;
    try {
      if (!path.startsWith(scope)) {
        res.writeHead(404).end();
        return;
      }
      const file = resolve(dir, '.' + (path.endsWith('/') ? path + 'index.html' : path));
      if (withholdPlate && path.endsWith('/folio/house-7.webp')) {
        res.writeHead(503).end();
        return;
      }
      const b = await readFile(file);
      if (throttle) {
        const now = Date.now();
        linkAvailableAt = Math.max(now + 100, linkAvailableAt) + (b.byteLength * 8) / 10000;
        await new Promise((ready) => setTimeout(ready, linkAvailableAt - now));
      }
      traffic.push({ path, bytes: b.byteLength, completedAt: Date.now() });
      res
        .writeHead(200, {
          'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
          'Content-Security-Policy': csp,
          'Cache-Control': 'no-cache',
        })
        .end(b);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((accept) => server.listen(0, '127.0.0.1', accept));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Missing local preview');
  url = 'http://127.0.0.1:' + address.port + scope;
});
test.afterAll(async () => {
  await new Promise<void>((done) => server.close(() => done()));
  await rm(dir, { recursive: true, force: true });
});

test('legacy checkpoint restores through the next offer and revision on the assembled route', async ({
  page,
  context,
}) => {
  const legacy = JSON.parse(await readFile('tests/fixtures/legacy-v1.json', 'utf8'));
  const expected = createVellumHost(legacy.run.seed);
  expected.load(legacy.checkpoint);
  await restore(page, legacy);
  expect(await get(page)).toEqual(legacy.run);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const cached = await page.evaluate(async () => {
    const manifest = await (await fetch('./manifest.webmanifest')).json();
    const entries = (
      await Promise.all(
        (await caches.keys()).map(async (k) =>
          (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname),
        ),
      )
    ).flat();
    return { manifest, entries };
  });
  expect(cached.manifest.id).toBe(scope);
  expect(cached.entries.length).toBeGreaterThan(40);
  expect(cached.entries.every((s) => s.startsWith(scope))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByTestId('continue').click();
  let run = await get(page);
  for (let i = 0; run.status === 'battle' && i < 60; i++) {
    const m = choose(run);
    let command: VellumAction;
    if (m.kind === 'end') {
      command = { type: 'END_BEAT', payload: {} };
      await page.getByTestId('end-beat').click();
    } else if (m.kind === 'break') {
      command = { type: 'BREAK_LAW', payload: { index: m.index } };
      await page.locator('[data-break="' + m.index + '"]').click();
    } else {
      command = {
        type: m.kind === 'play' ? 'PLAY_CARD' : 'SEAL_CARD',
        payload: { index: m.index },
      };
      await page.locator('[data-hand="' + m.index + '"]').click();
      await page.getByTestId(m.kind === 'play' ? 'write' : 'seal').click();
    }
    run = await get(page);
    expect(run).toEqual(expected.dispatch(command).snapshot.entities.run);
  }
  expect(run.status).toBe('reward');
  await capture(page, 'revision');
  const id = run.offers[0];
  await page.locator('.rewards [data-card="' + id + '"]').click();
  expect(await get(page)).toEqual(
    expected.dispatch({ type: 'REVISE', payload: { choice: id, route: 'open' } }).snapshot.entities
      .run,
  );
});

test('full mixed hand cancels, commits by keyboard, expires laws and pays break debt', async ({
  page,
}) => {
  const run = makeRun('echo', 'campaign', 121, 24);
  run.hand = ['jade-3', 'iron-1', 'ember-0', 'echo-6', 'iron-1', 'jade-5', 'echo-14', 'ember-15'];
  run.upgrades = ['iron-1'];
  run.deck = [...run.hand, ...run.draw];
  run.energy = 6;
  const career = freshCareer(),
    settings = { music: false, sfx: false, reducedMotion: false };
  const host = createVellumHost(run.seed);
  host.boot(run.seed);
  host.dispatch({ type: 'HYDRATE_STATE', payload: { run, career } });
  await restore(page, { version: 1, seen: true, settings, career, run });
  await page.setViewportSize({ width: 390, height: 844 });
  const check = async (cmd: VellumAction) =>
    expect(await get(page)).toEqual(host.dispatch(cmd).snapshot.entities.run);
  const leaf = page.locator('[data-hand="0"]');
  const start = await leaf.boundingBox(),
    arena = await page.locator('.duel-arena').boundingBox(),
    laws = await page.locator('.laws').boundingBox();
  await page.mouse.move(start!.x + 20, start!.y + 30);
  await page.mouse.down();
  await page.mouse.move(arena!.x + 30, arena!.y + 30, { steps: 5 });
  await expect(page.locator('.duel-arena')).toHaveClass(/drop-active/);
  await expect(page.locator('.floating-leaf')).toHaveCount(1);
  await page.mouse.move(laws!.x + 40, laws!.y + 24, { steps: 5 });
  await expect(page.locator('.laws')).toHaveClass(/drop-active/);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('.floating-leaf')).toHaveCount(0);
  expect(await get(page)).toEqual(run);
  await expect(leaf).toBeFocused();
  await page.getByTestId('seal').press('Enter');
  await check({ type: 'SEAL_CARD', payload: { index: 0 } });
  await leaf.press('Enter');
  await page.getByTestId('seal').press('Enter');
  await check({ type: 'SEAL_CARD', payload: { index: 0 } });
  expect((await get(page)).laws.map((l) => l.charges)).toEqual([3, 4]);
  const checkpoint = await page.evaluate(() => localStorage.getItem('vellum-oath-save')!);
  await leaf.press('Enter');
  await page.getByTestId('write').press('Enter');
  await check({ type: 'PLAY_CARD', payload: { index: 0 } });
  await page.locator('[data-break="1"]').press('Enter');
  await check({ type: 'BREAK_LAW', payload: { index: 1 } });
  expect((await get(page)).debt).toBe(2);
  await page.getByTestId('end-beat').press('Enter');
  await check({ type: 'END_BEAT', payload: {} });
  expect((await get(page)).debt).toBe(0);
  await restore(page, JSON.parse(checkpoint));
  host.load(JSON.parse(checkpoint).checkpoint);
  for (let i = 0; i < 4; i++) {
    await page.getByTestId('end-beat').click();
    await check({ type: 'END_BEAT', payload: {} });
    expect((await get(page)).laws.map((l) => l.charges)).toEqual([[2, 3], [1, 2], [1], []][i]);
  }
});

test('folio content and PCM are readable after an offline install, with scoped CSP', async ({
  page,
  context,
}, info) => {
  test.setTimeout(100000);
  const violations: string[] = [];
  await page.exposeFunction('recordPolicy', (blocked: string) => violations.push(blocked));
  await page.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (e) =>
      (window as any).recordPolicy(e.blockedURI),
    ),
  );
  await page.goto(url);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.getByRole('button', { name: 'The 72 clauses' }).click();
  for (const school of SCHOOLS) {
    await page.getByRole('button', { name: school.name, exact: true }).click();
    const expected = CARDS.filter((c) => c.school === school.id);
    expect(
      await page
        .locator('.card-book [data-card]')
        .evaluateAll((ns) => ns.map((n) => n.getAttribute('data-card'))),
    ).toEqual(expected.map((c) => c.id));
    expect(
      await page
        .locator('.card-book .print')
        .evaluateAll((ns) => new Set(ns.map((n) => getComputedStyle(n).backgroundPosition)).size),
    ).toBe(18);
    await capture(page, info.project.name + '-school-' + school.id);
  }
  const recordings = await page.evaluate(async () => {
    const ctx = new AudioContext();
    try {
      const lengths: Record<string, number> = {};
      const map = await (await fetch('./folio/cue-map.json')).json();
      for (const f of ['desk-cues', 'ground', 'room0', 'room1']) {
        const audio = await ctx.decodeAudioData(
          await (await fetch('./folio/' + f + '.m4a')).arrayBuffer(),
        );
        if (f === 'desk-cues') {
          for (const v of Object.values(map) as { start: number; duration: number }[]) {
            if (v.start + v.duration > audio.duration + 0.03) throw Error('Cue exceeds sheet');
            const cut = audio
              .getChannelData(0)
              .subarray(
                Math.ceil(v.start * audio.sampleRate),
                Math.floor((v.start + v.duration) * audio.sampleRate),
              );
            if (!cut.some((x) => Math.abs(x) > 0.02)) throw Error('Silent cue');
          }
        }
        lengths[f] = Math.round(audio.duration);
      }
      return lengths;
    } finally {
      await ctx.close();
    }
  });
  expect(recordings.ground).toBe(64);
  expect(recordings.room0).toBe(20);
  expect(recordings.room1).toBe(24);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const career = freshCareer();
  career.unlocked = 47;
  for (let h = 0; h < HOUSES.length; h++) {
    const r = makeRun(SCHOOLS[h % 4].id, 'campaign', 701, h * 6);
    await restore(page, {
      version: 1,
      seen: true,
      career,
      run: r,
      settings: { music: false, sfx: false, reducedMotion: true },
    });
    await page.locator('[data-hand="0"]').click();
    expect(
      await page.locator('.rival .pigment').evaluate((img: HTMLImageElement) => img.naturalWidth),
    ).toBe(512);
    await expect(page.locator('.rival-name small')).toHaveText(HOUSES[h].name);
    await capture(page, info.project.name + '-house-' + h);
  }
  expect(violations).toEqual([]);
});

test('crowded court stays usable at the five review sizes and rejects unpaid drops', async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const run = makeRun('iron', 'campaign', 190, 17);
  run.hand = ['jade-17', 'iron-4', 'ember-0', 'echo-6', 'iron-1', 'jade-5', 'echo-14', 'ember-15'];
  run.laws = [
    { id: 'ember-5', charges: 2 },
    { id: 'echo-3', charges: 4 },
  ];
  run.upgrades = ['echo-3'];
  run.deck = [...run.hand, ...run.draw, ...run.laws.map((l) => l.id)];
  run.debt = 2;
  run.energy = 1;
  run.played = 3;
  Object.assign(run.enemy, { burn: 4, poison: 3, weak: 2, expose: 1, guard: 7 });
  const save = {
    version: 1,
    seen: true,
    career: freshCareer(),
    run,
    settings: { music: false, sfx: false, reducedMotion: true },
  };
  await restore(page, save);
  await page.locator('[data-hand="0"]').click();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [440, 956],
    [1280, 720],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator('.intent > div')).toHaveCount(3);
    await expect(page.locator('[data-break]')).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await expect(page.getByTestId('write')).toBeDisabled();
    const printedMargin = await page
      .locator('[data-hand="0"]')
      .evaluate(
        (card) =>
          card.querySelector('.card-school')!.getBoundingClientRect().top -
          card.querySelector('small')!.getBoundingClientRect().bottom,
      );
    expect(printedMargin).toBeGreaterThanOrEqual(0);
    await capture(page, info.project.name + '-busy-' + width);
    await expect(page.getByTestId('end-beat')).toBeInViewport({ ratio: 1 });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const card = page.locator('[data-hand="0"]');
  await card.dragTo(page.locator('.duel-arena'));
  await expect(page.locator('.dispatch')).toContainText('Insufficient ink');
  expect(await get(page)).toEqual(run);
  await capture(page, info.project.name + '-denied');
});

test('cold cover, warm offline play and drag pacing on the assembled desk', async ({
  page,
  context,
}, info) => {
  test.setTimeout(90000);
  throttle = process.env.VELLUM_THROTTLE === '1';
  linkAvailableAt = 0;
  traffic.length = 0;
  const begin = Date.now();
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('new-game').waitFor();
  const firstBytes = traffic.reduce((n, r) => n + r.bytes, 0),
    firstMs = Date.now() - begin;
  await page.getByTestId('new-game').click();
  await page.locator('[data-hand]:not(.unaffordable)').first().click();
  await page.getByTestId('write').click();
  expect((await get(page)).played).toBe(1);
  const actionBytes = traffic.reduce((n, r) => n + r.bytes, 0);
  const foregroundBytes = await page.evaluate(() =>
    [
      ...performance.getEntriesByType('navigation'),
      ...performance.getEntriesByType('resource'),
    ].reduce((n, r) => n + ((r as PerformanceResourceTiming).encodedBodySize || 0), 0),
  );
  const actionMs = Date.now() - begin;
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const installBytes = traffic.reduce((n, r) => n + r.bytes, 0);
  const installMs = Date.now() - begin;
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  const warm = Date.now();
  await page.reload();
  await page.getByTestId('continue').click();
  const warmMs = Date.now() - warm;
  const src = await page.locator('[data-hand="0"]').boundingBox();
  await page.mouse.move(src!.x + 30, src!.y + 20);
  await page.mouse.down();
  await page.mouse.move(src!.x + 35, src!.y - 19);
  const frames = page.evaluate(
    () =>
      new Promise<number[]>((done) => {
        const times: number[] = [];
        let previous = 0;
        const tick = (now: number) => {
          if (previous) times.push(now - previous);
          previous = now;
          if (times.length < 120) requestAnimationFrame(tick);
          else done(times.sort((a, b) => a - b));
        };
        requestAnimationFrame(tick);
      }),
  );
  for (let k = 0; k < 10; k++)
    await page.mouse.move(src!.x + 40 + (k % 2) * 28, src!.y - 35 - (k % 2) * 50, { steps: 8 });
  const samples = await frames;
  await page.keyboard.press('Escape');
  await page.mouse.up();
  const residency = await page.evaluate(async () => {
    const entries = await caches.keys();
    const installed = await caches.open(entries.find((name) => name.includes('vellum-oath'))!);
    const requests = await installed.keys();
    const sizes = await Promise.all(
      requests.map(async (req) => (await (await installed.match(req))!.arrayBuffer()).byteLength),
    );
    return {
      cachedEntries: requests.length,
      cachedBodyBytes: sizes.reduce((a, b) => a + b, 0),
      jsHeapSample:
        (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
          ?.usedJSHeapSize ?? null,
    };
  });
  const details = {
    residency,
    profile: throttle ? '10 Mb/s aggregate body budget, 100 ms request latency' : 'local loopback',
    firstBytes,
    firstMs,
    actionBytes,
    foregroundBytes,
    actionMs,
    installBytes,
    installMs,
    warmMs,
    deliveries: traffic.map(({ path, bytes, completedAt }) => ({
      path,
      bytes,
      ms: completedAt - begin,
    })),
    requests: traffic.length,
    duplicateRequests: traffic.length - new Set(traffic.map((r) => r.path)).size,
    drag: {
      samples: samples.length,
      p50: samples[60],
      p95: samples[114],
      p99: samples[118],
      max: samples.at(-1),
    },
  };
  await mkdir('evidence/folio', { recursive: true });
  await writeFile(
    'evidence/folio/' + info.project.name + '-measurement.json',
    JSON.stringify(details, null, 2),
  );
  expect(firstBytes).toBeLessThanOrEqual(3.5 * 1024 * 1024);
  expect(foregroundBytes).toBeLessThanOrEqual(3.5 * 1024 * 1024);
  expect(await page.locator('.floating-leaf').count()).toBe(0);
});

test('an incomplete first install is visible and a later action can finish it', async ({
  page,
  context,
}) => {
  throttle = false;
  withholdPlate = true;
  try {
    await page.goto(url);
    await page.getByTestId('new-game').click();
    await page.getByTestId('end-beat').click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Offline installation is incomplete' }),
    ).toBeVisible();
    expect((await get(page)).beat).toBe(1);
  } finally {
    withholdPlate = false;
  }
  await page.getByTestId('end-beat').click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByTestId('continue').click();
  expect((await get(page)).beat).toBe(2);
});
