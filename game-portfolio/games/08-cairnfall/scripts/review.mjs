/** Assemble this scope with the arcade's real worker, headers and menu navigation. */
import * as fs from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { createServer } from 'node:http';
import { performance } from 'node:perf_hooks';
import { chromium, webkit } from 'playwright';
import { finalizeGame } from '../../../tools/arcade-build.mjs';

await fs.mkdir('.cache', { recursive: true });
const root = await fs.mkdtemp(resolve('.cache/assembled-'));
const scope = '/games/cairnfall/',
  directory = join(root, scope);
const evidence = resolve('evidence/review');
await fs.mkdir(evidence, { recursive: true });
await fs.mkdir(directory, { recursive: true });
await fs.cp('dist', directory, { recursive: true });
const arcade = resolve('../../arcade');
const get = (path) => fs.readFile(join(arcade, path), 'utf8');
await finalizeGame(
  directory,
  { slug: '08-cairnfall' },
  await get('game-service-worker.js'),
  await get('game-navigation.js'),
  await get('public/updates.js'),
);
const csp = (await fs.readFile('public/_headers', 'utf8'))
  .split('Content-Security-Policy: ')[1]
  .split('\n')[0];
const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.avif': 'image/avif',
  '.ogg': 'audio/ogg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};
let requests = [];
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  try {
    if (!path.startsWith(scope)) throw Error('Out of scope');
    const file = join(root, path.endsWith('/') ? path + 'index.html' : path);
    const data = await fs.readFile(file);
    res.writeHead(200, {
      'Content-Type': mime[extname(file)] || 'text/plain',
      'Content-Security-Policy': csp,
      'Cache-Control': 'no-cache',
      'Content-Length': data.length,
    });
    res.end(data, () => requests.push({ path, bytes: data.length, t: performance.now() }));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + server.address().port + scope;
const checks = (condition, message) => {
  if (!condition) throw Error(message);
};
try {
  for (const name of process.argv.slice(2).length
    ? process.argv.slice(2)
    : ['chromium', 'webkit']) {
    const settings =
      name === 'chromium'
        ? { args: ['--mute-audio'] }
        : { env: { ...process.env, GST_AUDIO_SINK: 'fakesink' } };
    const b = await (name === 'chromium' ? chromium : webkit).launch(settings);
    try {
      const ctx = await b.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        deviceScaleFactor: 1,
      });
      const p = await ctx.newPage();
      const errors = [],
        outside = [];
      p.on('pageerror', (e) => errors.push(String(e)));
      p.on('request', (req) => {
        if (!req.url().startsWith(url)) outside.push(req.url());
      });
      await p.addInitScript(() => {
        window.csp = [];
        document.addEventListener('securitypolicyviolation', (e) => window.csp.push(e.blockedURI));
      });
      requests = [];
      const start = performance.now();
      await p.goto(url, { waitUntil: 'domcontentloaded' });
      await p.getByTestId('new-game').waitFor();
      const usable = performance.now();
      await p.getByTestId('new-game').tap();
      await p.locator('[data-action=drop]').tap();
      await p.waitForFunction(() => document.querySelector('#supply')?.textContent === '4');
      const action = performance.now();
      await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      const installed = performance.now();
      const report = {
        engine: name,
        scope,
        firstMenuMs: usable - start,
        firstActionMs: action - start,
        installMs: installed - start,
        responseBodyBytesThroughMenu: requests
          .filter((r) => r.t <= usable)
          .reduce((a, r) => a + r.bytes, 0),
        responseBodyBytesThroughAction: requests
          .filter((r) => r.t <= action)
          .reduce((a, r) => a + r.bytes, 0),
        responseBodyBytesThroughInstall: requests
          .filter((r) => r.t <= installed)
          .reduce((a, r) => a + r.bytes, 0),
        duplicateBodyRequests: requests.length - new Set(requests.map((r) => r.path)).size,
      };
      await p.reload();
      await p.getByTestId('continue').tap();
      await p.waitForTimeout(300);
      await ctx.setOffline(true);
      await p.reload();
      await p.getByTestId('continue').tap();
      checks((await p.locator('#supply').textContent()) === '4', 'Offline supply restoration');
      await ctx.setOffline(false);
      await p.getByTestId('pause').tap();
      await p.getByTestId('back').tap();
      // Unlock a representative trial via a valid v4 journal, then place all sample stones through controls.
      await p.addInitScript(() => {
        const s = JSON.parse(localStorage.getItem('cairnfall-save'));
        s.unlocked = 24;
        delete s.kernel;
        localStorage.setItem('cairnfall-save', JSON.stringify(s));
      });
      await p.reload();
      await p.locator('[data-trial="24"]').tap();
      await p.getByTestId('new-game').tap();
      for (const x of [163, 250, 208, 162, 256]) {
        const bounds = await p.locator('#c').boundingBox();
        await p.touchscreen.tap(bounds.x + (x / 420) * bounds.width, bounds.y + 78);
        await p.waitForTimeout(350);
      }
      const sample = await p.evaluate(() => JSON.parse(localStorage.getItem('cairnfall-save')));
      checks(!sample.ended && sample.bodies.length >= 4, 'Advanced scene did not retain the pile');
      report.liveBodies = sample.bodies.length;
      const frames = await p.evaluate(
        () =>
          new Promise((resolve) => {
            const times = [];
            let last = 0;
            const frame = (t) => {
              if (last) times.push(t - last);
              last = t;
              if (times.length < 150) requestAnimationFrame(frame);
              else resolve(times);
            };
            requestAnimationFrame(frame);
          }),
      );
      frames.sort((a, b) => a - b);
      report.frameSamples = frames.length;
      report.p50FrameMs = frames[Math.floor(frames.length * 0.5)];
      report.p95FrameMs = frames[Math.floor(frames.length * 0.95)];
      await p.screenshot({ path: join(evidence, name + '-advanced.png') });
      const latencies = await p.evaluate(async () => {
        const times = [];
        for (let i = 0; i < 30; i++) {
          const start = performance.now();
          document.querySelector('[data-action="' + (i % 2 ? 'left' : 'right') + '"]').click();
          await new Promise((resolve) => requestAnimationFrame(() => resolve()));
          times.push(performance.now() - start);
        }
        return times.sort((a, b) => a - b);
      });
      report.clickToNextRafP95Ms = latencies[Math.floor(0.95 * latencies.length)];
      report.csp = await p.evaluate(() => window.csp);
      report.errors = errors;
      report.outside = outside;
      report.offlineCache = await p.evaluate(async () => {
        const cache = await caches.open((await caches.keys())[0]);
        return (await cache.keys()).length;
      });
      checks(
        errors.length === 0 && outside.length === 0 && report.csp.length === 0,
        'Scope or browser errors ' + JSON.stringify(report),
      );
      await fs.writeFile(join(evidence, name + '.json'), JSON.stringify(report, null, 2) + '\n');
      console.log(JSON.stringify(report));
      await ctx.close();
    } finally {
      await b.close();
    }
  }
} finally {
  await new Promise((resolve) => server.close(resolve));
}
