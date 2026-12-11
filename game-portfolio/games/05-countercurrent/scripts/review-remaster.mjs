/** Run after npm run build. Creates only ignored, local review evidence. */
import { chromium, webkit } from 'playwright';
import { mkdir, mkdtemp, readFile, cp, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { finalizeGame } from '../../../tools/arcade-build.mjs';

await mkdir('evidence/remaster', { recursive: true });
const root = await mkdtemp(path.resolve('evidence/remaster/site-'));
const scope = '/games/countercurrent/';
const destination = path.join(root, scope);
await mkdir(destination, { recursive: true });
await cp(process.argv[2] ?? 'dist', destination, { recursive: true });
const arcade = path.resolve('../../arcade');
const assets = await Promise.all(
  ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map((src) =>
    readFile(path.join(arcade, src), 'utf8'),
  ),
);
await finalizeGame(destination, { slug: '05-countercurrent' }, ...assets);
const types = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.avif': 'image/avif',
  '.ogg': 'audio/ogg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};
const headers = await readFile('public/_headers', 'utf8');
const csp = headers
  .split('\n')
  .find((line) => line.includes('Content-Security-Policy:'))
  .split(': ')
  .slice(1)
  .join(': ');
const requests = [];
const offlineRequests = [];
let online = true;
let writtenBytes = 0;
// Pace the origin, including service-worker requests. All responses share the
// 10 Mb/s pipe and wait 100 ms before their first body byte.
const downloads = [];
const pump = setInterval(() => {
  let budget = 25000;
  while (budget > 0 && downloads.length) {
    const job = downloads.shift();
    if (job.res.destroyed) continue;
    const count = Math.min(budget, 4096, job.body.length - job.offset);
    job.res.write(job.body.subarray(job.offset, job.offset + count));
    writtenBytes += count;
    job.offset += count;
    budget -= count;
    if (job.offset === job.body.length) job.res.end();
    else downloads.push(job);
  }
}, 20);
pump.unref();
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (!online) {
      offlineRequests.push(pathname);
      req.socket.destroy();
      return;
    }
    const filename = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
    const data = await readFile(path.join(root, filename));
    const ext = path.extname(filename),
      compress =
        /\.(js|css|html|json|gltf|svg|txt|webmanifest)$/.test(filename) &&
        req.headers['accept-encoding']?.includes('gzip');
    const body = compress ? gzipSync(data, { level: 3 }) : data;
    res.writeHead(200, {
      'Content-Type': types[ext] || 'text/plain',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': csp,
      'Cache-Control': 'no-cache',
      'Content-Length': body.length,
      ...(compress ? { 'Content-Encoding': 'gzip' } : {}),
    });
    res.once('finish', () => requests.push({ pathname, bytes: body.length }));
    setTimeout(() => downloads.push({ res, body, offset: 0 }), 100);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port + scope;
const results = {};
try {
  for (const [name, engine] of [
    ['chromium', chromium],
    ['webkit', webkit],
  ]) {
    online = true;
    const browser = await engine.launch(
      name === 'chromium'
        ? {
            executablePath: process.env.CHROMIUM_PATH,
            args: ['--mute-audio', '--enable-unsafe-swiftshader'],
          }
        : {},
    );
    try {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        deviceScaleFactor: 1,
      });
      await ctx.addInitScript(() => {
        // Benchmarks run silently on both platforms. Decode coverage is independent.
        if (!localStorage.getItem('countercurrent-save'))
          localStorage.setItem(
            'countercurrent-save',
            JSON.stringify({
              version: 4,
              race: null,
              unlocked: 0,
              medals: Array(18).fill(0),
              scores: Array(18).fill(0),
              best: Array(18).fill(0),
              selectedHull: 'drifter',
              settings: { music: false, sfx: false, reducedMotion: false },
              runs: 0,
            }),
          );
        window.reviewCSP = [];
        document.addEventListener('securitypolicyviolation', (e) =>
          window.reviewCSP.push(e.blockedURI),
        );
      });
      const page = await ctx.newPage(),
        errors = [];
      let phase = 'cold navigation';
      page.on('pageerror', (e) => errors.push({ phase, message: e.message }));
      const start = requests.length;
      const startBytes = writtenBytes;
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await page.getByTestId('new-game').waitFor();
      const usableMs = await page.evaluate(() => Math.round(performance.now()));
      const atControl = writtenBytes - startBytes;
      await page.getByTestId('new-game').tap();
      await page.locator('#rudder').tap();
      await page.waitForFunction(
        () => JSON.parse(document.querySelector('#world').dataset.race).time > 0,
      );
      const actionMs = await page.evaluate(() => Math.round(performance.now()));
      const atAction = writtenBytes - startBytes;
      await page.getByTestId('pause').tap();
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
      const throughReady = writtenBytes - startBytes;
      const offlineReadyMs = await page.evaluate(() => Math.round(performance.now()));
      await page.reload();
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      const files = await page.evaluate(async () => {
        const name = (await caches.keys()).find((k) => k.includes('05-countercurrent'));
        const cache = await caches.open(name),
          urls = await cache.keys();
        let bytes = 0;
        for (const url of urls) bytes += (await (await cache.match(url)).arrayBuffer()).byteLength;
        return { name, count: urls.length, bytes };
      });
      // Complete the arcade's automatic update request before cutting the wire.
      await page.waitForFunction(() =>
        document.querySelector('.small-worlds-menu-tools')?.textContent?.includes('up to date'),
      );
      phase = 'installed offline navigation';
      await ctx.setOffline(true);
      const beforeOffline = requests.length;
      const beforeOfflineAttempts = offlineRequests.length;
      online = false;
      server.closeAllConnections();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByTestId('continue').waitFor();
      const warmUsableMs = await page.evaluate(() => Math.round(performance.now()));
      await page.getByTestId('continue').tap();
      await page.getByTestId('resume').waitFor();
      const warmContinueMs = await page.evaluate(() => Math.round(performance.now()));
      const savedRaceTime = await page
        .locator('#world')
        .evaluate((world) => JSON.parse(world.dataset.race).time);
      await page.getByTestId('resume').tap();
      await page.locator('#rudder').tap();
      await page.waitForFunction(
        (previous) => JSON.parse(document.querySelector('#world').dataset.race).time > previous,
        savedRaceTime,
      );
      const warmActionMs = await page.evaluate(() => Math.round(performance.now()));
      await page.getByTestId('pause').tap();
      await page.screenshot({ path: 'evidence/remaster/' + name + '-arcade-offline-pause.png' });
      const violations = await page.evaluate(() => window.reviewCSP);
      const fetched = new Map();
      for (const { pathname, bytes } of requests.slice(start, beforeOffline)) {
        const previous = fetched.get(pathname) ?? { count: 0, bytes: 0 };
        fetched.set(pathname, { count: previous.count + 1, bytes: previous.bytes + bytes });
      }
      results[name] = {
        usableMs,
        actionMs,
        warmUsableMs,
        warmContinueMs,
        warmActionMs,
        warmOriginResponses: requests.length - beforeOffline,
        warmBlockedOriginRequests: offlineRequests.slice(beforeOfflineAttempts),
        onlineRepeatedResponses: Object.fromEntries(
          [...fetched].filter(([, entry]) => entry.count > 1),
        ),
        offlineReadyMs,
        bytesAtControl: atControl,
        bytesAtAction: atAction,
        bytesThroughReady: throughReady,
        files,
        violations,
        errors,
        outOfScope: requests
          .slice(start)
          .filter((r) => !r.pathname.startsWith(scope))
          .map((r) => r.pathname),
      };
      if (errors.length || violations.length || results[name].outOfScope.length)
        throw Error(JSON.stringify(results[name]));
      await ctx.close();
    } finally {
      await browser.close();
    }
  }
} finally {
  await writeFile('evidence/remaster/subpath.json', JSON.stringify(results, null, 2));
  clearInterval(pump);
  server.close();
}
