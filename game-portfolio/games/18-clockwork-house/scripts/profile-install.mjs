import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

// A single shaped connection budget includes the page, media and service worker.
const scope = '/games/clockwork-house/';
const root = resolve('dist');
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.html': 'text/html',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.ogg': 'audio/ogg',
  '.glb': 'model/gltf-binary',
};
const queue = [];
const requests = new Map();
let delivered = 0;
let online = true;
let last = performance.now();
const clock = setInterval(() => {
  const now = performance.now();
  let allowance = Math.floor(Math.min(now - last, 100) * 1250);
  last = now;
  while (allowance > 0 && queue.length) {
    const item = queue.shift();
    if (item.res.destroyed) continue;
    const end = Math.min(
      item.offset + allowance,
      item.offset + 8192,
      item.data.length,
    );
    item.res.write(item.data.subarray(item.offset, end));
    const bytes = end - item.offset;
    delivered += bytes;
    allowance -= bytes;
    item.offset = end;
    if (end === item.data.length) item.res.end();
    else queue.push(item);
  }
}, 10);
const server = createServer(async (req, res) => {
  if (!online) {
    res.destroy();
    return;
  }
  const path = new URL(req.url, 'http://localhost').pathname;
  const target = resolve(root, path.slice(scope.length) || 'index.html');
  if (!path.startsWith(scope) || !target.startsWith(root + sep)) {
    res.writeHead(404).end();
    return;
  }
  try {
    let data = await readFile(target);
    const headers = {
      'Content-Type': types[extname(target)] ?? 'application/octet-stream',
      'Accept-Ranges': 'bytes',
    };
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
    if (range) {
      const first = Number(range[1]);
      const end = range[2]
        ? Math.min(Number(range[2]) + 1, data.length)
        : data.length;
      if (first >= end) {
        res.writeHead(416).end();
        return;
      }
      headers['Content-Range'] = `bytes ${first}-${end - 1}/${data.length}`;
      data = data.subarray(first, end);
    }
    headers['Content-Length'] = data.length;
    requests.set(path, (requests.get(path) ?? 0) + 1);
    setTimeout(() => {
      if (res.destroyed || !online) {
        res.destroy();
        return;
      }
      res.writeHead(range ? 206 : 200, headers);
      queue.push({ res, data, offset: 0 });
    }, 100);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}${scope}`;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
});
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
  });
  const page = await context.newPage();
  const result = {};
  for (const phase of ['cold', 'offline']) {
    if (phase === 'offline') {
      online = false;
      for (const { res } of queue.splice(0)) res.destroy();
      await context.setOffline(true);
    }
    const began = performance.now(),
      bytes = delivered;
    const mark = () => ({
      ms: Math.round(performance.now() - began),
      bodyBytesServed: delivered - bytes,
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('new-game').waitFor();
    const title = mark();
    await page.getByTestId('new-game').tap();
    await page.locator('[data-input=right]').tap();
    await page.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem('clockwork-house-save'))?.run.turn ===
        1,
    );
    const beat = mark();
    await page.locator('#house-canvas[data-ready=true]').waitFor();
    const cabinet = mark();
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const offlineReady = mark();
    const cache = await page.evaluate(async () => {
      const key = (await caches.keys()).find((k) =>
        k.startsWith('clockwork-house-'),
      );
      const store = await caches.open(key);
      let bodyBytes = 0;
      const assets = await store.keys();
      for (const req of assets)
        bodyBytes += (await (await store.match(req)).arrayBuffer()).byteLength;
      return { assets: assets.length, bodyBytes };
    });
    result[phase] = { title, beat, cabinet, offlineReady, cache };
  }
  result.repeatRequests = Object.fromEntries(
    [...requests]
      .filter(([, count]) => count > 1)
      .map(([name, count]) => [
        name.slice(scope.length) || 'index route',
        count,
      ]),
  );
  result.profile =
    'Shared Linux software rendering, DPR 2, 390×844, uncompressed HTTP bodies, 10 Mbit/s aggregate and 100 ms response delay. Markers include Playwright touch actionability checks. Cold traffic includes worker installation.';
  await mkdir('evidence/remaster/final', { recursive: true });
  await writeFile(
    'evidence/remaster/final/installation.json',
    JSON.stringify(result, null, 2),
  );
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
  clearInterval(clock);
  server.closeAllConnections();
  await new Promise((ok) => server.close(ok));
}
