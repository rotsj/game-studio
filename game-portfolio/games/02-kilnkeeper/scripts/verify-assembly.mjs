// Exercise the real aggregate finalizer on just Kilnkeeper's production distribution.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import * as fs from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium, webkit } from 'playwright';
import { finalizeGame } from '../../../tools/arcade-build.mjs';

const key = '02-kilnkeeper';
const base = '/games/kilnkeeper/';
await fs.mkdir('.cache', { recursive: true });
const assembly = await fs.mkdtemp(resolve('.cache/assembled-scope-'));
const gameDir = join(assembly, base);
const arcade = '../../arcade/';
const at = (file) => fs.readFile(arcade + file, 'utf8');
await fs.mkdir(gameDir, { recursive: true });
await fs.cp('dist', gameDir, { recursive: true });
const built = await finalizeGame(
  gameDir,
  { slug: key },
  await at('game-service-worker.js'),
  await at('game-navigation.js'),
  await at('public/updates.js'),
);
await fs.writeFile(
  join(assembly, 'site-build.json'),
  JSON.stringify({ version: built.version, games: [built] }),
);
const headers = await fs.readFile('public/_headers', 'utf8');
const policy = headers.match(/Content-Security-Policy: (.+)/)[1];
const types = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
};
let traffic = [];
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  try {
    const file = join(
      assembly,
      pathname.endsWith('/') ? pathname + 'index.html' : pathname,
    );
    if (!file.startsWith(assembly + '/')) return res.writeHead(403).end();
    const data = await fs.readFile(file);
    const mime = types[extname(file)] ?? 'application/octet-stream';
    const gzip = /text|javascript|svg|json/.test(mime);
    const body = gzip ? gzipSync(data) : data;
    traffic.push({ pathname, bytes: body.length });
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Security-Policy': policy,
      'Cache-Control': 'no-cache',
      ...(gzip ? { 'Content-Encoding': 'gzip' } : {}),
    });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port + base;
const results = { version: built.version };
try {
  for (const [name, engine] of [
    ['chromium', chromium],
    ['webkit', webkit],
  ]) {
    const browser = await engine.launch({
      args: name === 'chromium' ? ['--mute-audio'] : [],
    });
    try {
      traffic = [];
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      const errors = [];
      const outside = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('request', (req) => {
        const path = new URL(req.url()).pathname;
        if (!path.startsWith(base) && path !== '/site-build.json')
          outside.push(path);
      });
      if (name === 'chromium') {
        const session = await context.newCDPSession(page);
        await session.send('Network.enable');
        await session.send('Network.emulateNetworkConditions', {
          offline: false,
          latency: 100,
          downloadThroughput: 1250000,
          uploadThroughput: 1250000,
        });
      }
      const started = performance.now();
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      const id = (x) => page.getByTestId(x);
      await id('new-game').waitFor();
      const usableMs = Math.round(performance.now() - started);
      const usableBytes = traffic.reduce((s, r) => s + r.bytes, 0);
      await id('new-game').click();
      await id('pot-0').click();
      const firstActionMs = Math.round(performance.now() - started);
      await id('pot-1').click();
      await id('fire').click();
      assert.equal((await id('score').textContent()).trim(), '9');
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
      });
      const data = await page.evaluate(async () => {
        const names = await caches.keys(),
          cache = await caches.open(
            names.find((n) => n.startsWith('small-worlds-02-kilnkeeper-')),
          );
        let bytes = 0;
        for (const req of await cache.keys()) {
          const r = await cache.match(req);
          bytes += (await r.arrayBuffer()).byteLength;
        }
        const response = await fetch('./manifest.webmanifest');
        return {
          cacheFiles: (await cache.keys()).length,
          cacheBytes: bytes,
          manifestId: (await response.json()).id,
        };
      });
      const coldBytes = traffic.reduce((s, r) => s + r.bytes, 0);
      const duplicateResponses =
        traffic.length - new Set(traffic.map((r) => r.pathname)).size;
      await context.setOffline(true);
      const warmStarted = performance.now();
      await page.reload();
      await id('continue').click();
      await id('pot-2').click();
      const warmActionMs = Math.round(performance.now() - warmStarted);
      await id('pot-3').click();
      await id('fire').click();
      await id('result').waitFor();
      assert.equal(data.manifestId, base);
      assert.deepEqual(errors, []);
      assert.deepEqual(outside, []);
      results[name] = {
        usableMs,
        usableBytes,
        firstActionMs,
        coldBytes,
        duplicateResponses,
        warmActionMs,
        ...data,
        offlineScore: (await id('score').textContent()).trim(),
        errors,
        outside,
      };
      await context.close();
    } finally {
      await browser.close();
    }
  }
} finally {
  await new Promise((resolve) => server.close(resolve));
}
await fs.mkdir('evidence', { recursive: true });
await fs.writeFile(
  'evidence/assembled-scope.json',
  JSON.stringify(results, null, 2) + '\n',
);
console.log(results);
