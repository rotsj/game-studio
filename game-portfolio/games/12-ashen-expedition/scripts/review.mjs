// Run after the production build. Uses the same finalizer as the assembled arcade.
import { chromium, webkit } from 'playwright';
import { createServer } from 'node:http';
import * as fs from 'node:fs/promises';
import { resolve, extname, join } from 'node:path';
import { finalizeGame } from '../../../tools/arcade-build.mjs';
import { newRun, executePlan, visible } from '../src/rules.ts';
const args = process.argv.slice(2),
  engine = args.includes('webkit') ? 'webkit' : 'chromium';
const out = resolve('../../../docs/remaster/results/12-ashen-expedition');
await fs.mkdir('.cache', { recursive: true });
const temporary = await fs.mkdtemp(resolve('.cache/folio-review-' + engine + '-'));
const dest = join(temporary, 'games/ashen-expedition');
await fs.mkdir(dest, { recursive: true });
await fs.cp('dist', dest, { recursive: true });
const arcade = resolve('../../arcade');
const parts = await Promise.all(
  ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map((x) =>
    fs.readFile(join(arcade, x), 'utf8'),
  ),
);
await finalizeGame(dest, { slug: '12-ashen-expedition' }, ...parts);
const csp = (await fs.readFile('public/_headers', 'utf8')).match(
  /Content-Security-Policy: (.*)/,
)[1];
const types = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
};
let served = 0;
const outside = [];
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (!path.startsWith('/games/ashen-expedition/')) {
    outside.push(path);
    res.writeHead(404).end();
    return;
  }
  const suffix = path.slice('/games/ashen-expedition/'.length) || 'index.html';
  try {
    const data = await fs.readFile(join(dest, suffix));
    res.writeHead(200, {
      'Content-Type': types[extname(suffix)] ?? 'text/plain',
      'Content-Security-Policy': csp,
      'Cache-Control': 'no-cache',
    });
    res.end(data);
    served += data.length;
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + server.address().port + '/games/ashen-expedition/';
const browser = await (engine === 'chromium' ? chromium : webkit).launch(
  engine === 'chromium'
    ? { executablePath: process.env.CHROMIUM, args: ['--mute-audio'] }
    : { env: { ...process.env, GST_AUDIO_SINK: 'fakesink', WEBKIT_GST_AUDIO_SINK: 'fakesink' } },
);
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
  });
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    window.violations = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.violations.push(e.violatedDirective),
    );
  });
  const start = Date.now();
  await p.goto(url);
  await p.getByTestId('new-game').waitFor();
  const menuBytes = served;
  const menuMs = Date.now() - start;
  await p.getByTestId('new-game').click();
  await p.getByTestId('seed').fill('4');
  await p.locator('[data-class=vanguard]').click();
  await p.keyboard.press('ArrowUp');
  const actionMs = Date.now() - start,
    actionBytes = served;
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  const keys = await p.evaluate(async () => {
    const cache = await caches.open(
      (await caches.keys()).find((k) => k.startsWith('small-worlds-12')),
    );
    const reqs = await cache.keys();
    return Promise.all(
      reqs.map(async (req) => ({
        url: new URL(req.url).pathname,
        bytes: (await (await cache.match(req)).arrayBuffer()).byteLength,
      })),
    );
  });
  const readyBytes = served;
  const run = await p.evaluate(() => window.__ashen.state());
  await context.setOffline(true);
  await p.reload();
  await p.getByTestId('continue').click();
  if (JSON.stringify(run) !== JSON.stringify(await p.evaluate(() => window.__ashen.state())))
    throw Error('Offline state mismatch');
  await p.getByTestId('pause').click();
  await p.getByTestId('resume').click();
  // Capture delivered event to completed dispatch, and its next animation-frame callback.
  const timing = await p.evaluate(async () => {
    const samples = [],
      frames = [],
      activeIntervals = [];
    let tick, previous;
    const sampleFrame = (now) => {
      if (previous !== undefined) activeIntervals.push(now - previous);
      previous = now;
      tick = requestAnimationFrame(sampleFrame);
    };
    tick = requestAnimationFrame(sampleFrame);
    for (let i = 0; i < 24; i++) {
      await new Promise(requestAnimationFrame);
      const a = performance.now();
      const wait = document.querySelector('[data-action=wait]');
      if (!wait) break;
      wait.click();
      const commit = performance.now() - a;
      const frame = await new Promise((done) =>
        requestAnimationFrame(() => done(performance.now() - a)),
      );
      samples.push(commit);
      frames.push(frame);
    }
    cancelAnimationFrame(tick);
    const intervals = [];
    let last = await new Promise(requestAnimationFrame);
    for (let i = 0; i < 70; i++) {
      const now = await new Promise(requestAnimationFrame);
      intervals.push(now - last);
      last = now;
    }
    const summary = (arr) => {
      const s = arr.toSorted((a, b) => a - b);
      return {
        median: s[Math.floor(s.length * 0.5)],
        p95: s[Math.ceil(s.length * 0.95) - 1],
        max: s.at(-1),
        n: s.length,
      };
    };
    return {
      dispatchMs: summary(samples),
      nextFrameMs: summary(frames),
      turnFrameIntervalsMs: summary(activeIntervals),
      settledFrameIntervalsMs: summary(intervals),
    };
  });
  await context.setOffline(false);
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('ashen-expedition-save')));
  const measured = {
    engine,
    version: browser.version(),
    menuBytes,
    menuMs,
    actionMs,
    actionBytes,
    readyBytes,
    cachedFiles: keys.length,
    cachedBytes: keys.reduce((a, f) => a + f.bytes, 0),
    outside,
    timing,
  };
  if (keys.some((f) => !f.url.startsWith('/games/ashen-expedition/')))
    throw Error('Cross-scope cache');
  if (engine === 'chromium') {
    // These are reached states from the original planner; no extra lantern radius or discovered cells.
    let r = newRun('seeker', 101),
      high,
      best = -1,
      winning;
    for (let i = 0; i < 1800 && r.status === 'active'; i++) {
      const enemies = r.enemies.filter((e) => visible(r, e));
      const score =
        enemies.length * 11 +
        enemies.filter((e) => e.aim).length * 6 +
        (r.floor >= 20 ? 10 : 0) +
        r.discovered.filter((k) => k.startsWith('map-' + r.floor + '-')).length / 100;
      if (
        r.floor % 5 === 0 &&
        enemies.some((e) => e.behavior.startsWith('boss-')) &&
        score > best
      ) {
        high = structuredClone(r);
        best = score;
      }
      r = executePlan(r);
    }
    winning = r;
    async function load(run) {
      await p.goto(url);
      await p.getByTestId('new-game').waitFor();
      await p.evaluate(
        ({ r, s }) => {
          delete s.kernelCheckpoint;
          s.run = r;
          localStorage.setItem('ashen-expedition-save', JSON.stringify(s));
        },
        { r: run, s: saved },
      );
      await p.reload();
      await p.getByTestId('continue').click();
      await p.waitForTimeout(300);
      if ((await p.evaluate(() => window.__ashen.state().floor)) !== run.floor)
        throw Error('Legacy floor restoration failed');
    }
    await load(high);
    await p.screenshot({ path: join(out, 'guardian.jpg'), quality: 90 });
    await p.getByTestId('satchel').click();
    await p.screenshot({ path: join(out, 'satchel.jpg'), quality: 90 });
    await load(winning);
    await p.screenshot({ path: join(out, 'victory.jpg'), quality: 90 });
    let failed = newRun('cinder', 7);
    while (failed.status === 'active') failed = executePlan(failed, { kind: 'move', dx: 0, dy: 0 });
    await load(failed);
    await p.screenshot({ path: join(out, 'loss.jpg'), quality: 90 });
    measured.examinedGuardian = {
      floor: high.floor,
      visibleEnemies: high.enemies.filter((e) => visible(high, e)).length,
    };
  }
  const violations = await p.evaluate(() => window.violations);
  if (errors.length || violations.length) throw Error(JSON.stringify({ errors, violations }));
  await fs.writeFile(join(out, engine + '-scope.json'), JSON.stringify(measured, null, 2) + '\n');
  console.log(measured);
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
}
