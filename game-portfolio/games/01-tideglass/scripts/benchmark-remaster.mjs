// Run after npm run build. A local compressed server stages the real arcade finalizer.
// This measures a desktop browser process, not phone performance or CDN transfer.
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { performance } from 'node:perf_hooks';
import { finalizeGame } from '../../../tools/arcade-build.mjs';
import { makeChart, suggestedTurn, trace } from '../src/game.ts';

const staging = await mkdtemp(join(tmpdir(), 'tideglass-benchmark-'));
const directory = join(staging, 'games/tideglass');
const arcade = resolve('../../arcade');
await cp(resolve('dist'), directory, { recursive: true });
const [template, navigation, updates, headers] = await Promise.all([
  readFile(join(arcade, 'game-service-worker.js'), 'utf8'),
  readFile(join(arcade, 'game-navigation.js'), 'utf8'),
  readFile(join(arcade, 'public/updates.js'), 'utf8'),
  readFile(join(directory, '_headers'), 'utf8'),
]);
await finalizeGame(directory, { slug: '01-tideglass' }, template, navigation, updates);
const csp = headers
  .split('\n')
  .find((line) => line.trim().startsWith('Content-Security-Policy:'))
  .trim()
  .slice('Content-Security-Policy:'.length)
  .trim();
const mime = {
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
  '.txt': 'text/plain',
};
const requests = [];
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (!pathname.startsWith('/games/tideglass/')) return void res.writeHead(404).end();
    const relative = decodeURIComponent(pathname.slice('/games/tideglass/'.length));
    const file = resolve(directory, relative || 'index.html');
    if (!file.startsWith(directory + '/')) return void res.writeHead(403).end();
    const data = await readFile(file);
    const contentType = mime[extname(file)] ?? 'application/octet-stream';
    const compressible = /^(text\/|application\/(javascript|json|manifest\+json)|image\/svg)/.test(
      contentType,
    );
    const compressed = compressible && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    const body = compressed ? gzipSync(data, { level: 9 }) : data;
    requests.push({
      path: pathname,
      bodyBytes: body.length,
      originalBytes: data.length,
      compressed,
    });
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Security-Policy': csp,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      ...(compressed ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}),
    });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const address = server.address();
const base = `http://127.0.0.1:${address.port}/games/tideglass/`;
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
  const context = await browser.newContext({
    viewport: { width: 440, height: 956 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 100,
    downloadThroughput: 10_000_000 / 8,
    uploadThroughput: 10_000_000 / 8,
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.exposeFunction('recordCsp', (directive) => errors.push(`CSP ${directive}`));
  await page.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (event) =>
      window.recordCsp(event.violatedDirective),
    ),
  );
  const started = performance.now();
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('new-game').tap();
  await page.getByTestId('game-board').waitFor({ state: 'visible' });
  const firstActionMs = performance.now() - started;
  const firstActionRequests = requests.slice();
  const opening = await page.evaluate(
    () => JSON.parse(localStorage.getItem('tideglass-save')).current,
  );
  await page.locator(`[data-tile="${suggestedTurn(opening)}"]`).tap();
  const firstRotationMs = performance.now() - started;
  const firstRotationRequests = requests.slice();
  await page.evaluate(() => navigator.serviceWorker.ready);
  const offlineReadyMs = performance.now() - started;
  const offlineReadyRequests = requests.slice();
  const workerScope = await page.evaluate(
    async () => (await navigator.serviceWorker.getRegistration()).scope,
  );
  const current = await page.evaluate(
    () => JSON.parse(localStorage.getItem('tideglass-save')).current,
  );
  await context.setOffline(true);
  const beforeOffline = requests.length;
  await page.reload();
  await page.getByTestId('continue').tap();
  await page.getByTestId('game-board').waitFor({ state: 'visible' });
  const offlineReopen = await page.evaluate(
    () => JSON.parse(localStorage.getItem('tideglass-save')).current,
  );
  if (JSON.stringify(offlineReopen) !== JSON.stringify(current))
    throw Error('Saved chart did not restore offline');
  const requestsWhileOffline = requests.slice(beforeOffline);
  await context.setOffline(false);
  const dense = makeChart(57);
  await page.addInitScript((chart) => {
    const profile = JSON.parse(localStorage.getItem('tideglass-save'));
    profile.current = chart;
    profile.unlocked = 59;
    profile.settings = { music: false, sfx: false, reducedMotion: false };
    profile.touched = true;
    localStorage.setItem('tideglass-save', JSON.stringify(profile));
  }, dense);
  await page.reload();
  await page.getByTestId('continue').tap();
  await page.evaluate(() => {
    window.benchmarkFrames = new Promise((resolve) => {
      const samples = [];
      let last;
      function frame(time) {
        if (last !== undefined) samples.push(time - last);
        last = time;
        if (samples.length < 240) requestAnimationFrame(frame);
        else resolve(samples);
      }
      requestAnimationFrame(frame);
    });
  });
  const timings = [];
  const tileIndexes = dense.locked
    .map((locked, i) => (locked || !dense.tiles[i] ? -1 : i))
    .filter((i) => i >= 0);
  const previewTile = page.locator(`[data-tile="${tileIndexes[0]}"]`);
  const box = await previewTile.boundingBox();
  if (!box) throw Error('Dense chart preview tile is missing');
  await page.evaluate(() => {
    window.benchmarkPreview = null;
    document.addEventListener(
      'pointerdown',
      () => {
        const at = performance.now();
        requestAnimationFrame(() => {
          window.benchmarkPreview = performance.now() - at;
        });
      },
      { once: true, capture: true },
    );
  });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForFunction(() => window.benchmarkPreview !== null);
  const previewMs = await page.evaluate(() => window.benchmarkPreview);
  await page.mouse.up();
  for (const index of tileIndexes.slice(1, 8)) {
    if (await page.getByRole('dialog').count()) break;
    await page.evaluate(() => {
      window.benchmarkInput = null;
      document.addEventListener(
        'pointerup',
        () => {
          const at = performance.now();
          requestAnimationFrame(() => {
            window.benchmarkInput = performance.now() - at;
          });
        },
        { once: true, capture: true },
      );
    });
    await page.locator(`[data-tile="${index}"]`).tap();
    await page.waitForFunction(() => window.benchmarkInput !== null);
    timings.push(await page.evaluate(() => window.benchmarkInput));
  }
  const frames = await page.evaluate(() => window.benchmarkFrames);
  frames.sort((a, b) => a - b);
  const bodyBytes = (records) => records.reduce((sum, record) => sum + record.bodyBytes, 0);
  const result = {
    environment: {
      browser: await browser.version(),
      viewport: [440, 956],
      deviceScaleFactor: 2,
      host: process.platform,
      architecture: process.arch,
      throttling:
        'CDP page target, 10 Mbit/s down/up and 100 ms latency; service-worker requests may use a separate unthrottled target',
    },
    server: {
      compression: 'gzip level 9 for textual assets, original bytes for binary assets',
      bodyBytesExcludeHeaders: true,
      accounting:
        'Server response-body lengths for requests started by each marker, including in-flight responses. Worker requests are included.',
    },
    firstPlay: {
      firstActionMs: Math.round(firstActionMs),
      bodyBytes: bodyBytes(firstActionRequests),
      requests: firstActionRequests.length,
    },
    firstRotation: {
      ms: Math.round(firstRotationMs),
      bodyBytes: bodyBytes(firstRotationRequests),
      requests: firstRotationRequests.length,
    },
    offlineReady: {
      ms: Math.round(offlineReadyMs),
      bodyBytes: bodyBytes(offlineReadyRequests),
      requests: offlineReadyRequests.length,
      workerScope,
      cachedOfflineReopen: JSON.stringify(offlineReopen) === JSON.stringify(current),
      requestsWhileOffline,
    },
    denseDesktop: {
      chart: 58,
      nonemptyTiles: dense.tiles.filter(Boolean).length,
      initiallyWet: trace(dense).wet.length,
      frameCount: frames.length,
      frameSample: '240 animation frames including eight rotations',
      p95FrameMs: frames[Math.ceil(frames.length * 0.95) - 1],
      pointerDownToPreviewFrameMs: previewMs,
      pointerUpToNextFrameMs: timings,
    },
    errors,
    requestsThroughOfflineReady: offlineReadyRequests,
  };
  await mkdir('evidence', { recursive: true });
  await writeFile('evidence/remaster-benchmark.json', JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify({ ...result, requestsThroughOfflineReady: undefined }, null, 2));
  if (errors.length) process.exitCode = 1;
  await context.close();
} finally {
  await browser?.close();
  await new Promise((done) => server.close(done));
  await rm(staging, { recursive: true, force: true });
}
