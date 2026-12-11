/** Exercise the actual arcade finalizer, headers, nav and worker in one disposable scope. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, cp, readFile, writeFile } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
import { chromium, webkit } from 'playwright';
import { finalizeGame } from '../../../../tools/arcade-build.mjs';

const game = resolve(import.meta.dirname, '../..');
const arcade = resolve(game, '../../arcade');
const file = (name) => readFile(join(arcade, name), 'utf8');
await mkdir(join(game, '.cache'), { recursive: true });
const root = await mkdtemp(join(game, '.cache/scoped-'));
const route = '/games/wordweft/';
const dest = join(root, route);
await cp(process.argv[2] ?? join(game, 'dist'), dest, { recursive: true });
const [template, nav, updates] = await Promise.all(
  ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map(
    file,
  ),
);
await finalizeGame(dest, { slug: '19-wordweft' }, template, nav, updates);
const headers = await readFile(join(game, 'public/_headers'), 'utf8');
const policy = headers.match(/Content-Security-Policy: (.+)/)[1];
const types = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
};
let traffic = [];
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (!path.startsWith(route)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const target = join(root, path.endsWith('/') ? path + 'index.html' : path);
    const bytes = await readFile(target);
    traffic.push({ path, bytes: bytes.length });
    res.writeHead(200, {
      'Content-Type': types[extname(target)],
      'Content-Security-Policy': policy,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
      'Content-Length': bytes.length,
    });
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + server.address().port + route;
const bytes = () => traffic.reduce((s, r) => s + r.bytes, 0);
try {
  for (const [name, engine] of [
    ['chromium', chromium],
    ['webkit', webkit],
  ]) {
    const browser = await engine.launch(
      name === 'chromium'
        ? { args: ['--mute-audio'] }
        : {
            env: {
              ...process.env,
              GST_AUDIO_SINK: 'fakesink',
              WEBKIT_GST_AUDIO_SINK: 'fakesink',
            },
          },
    );
    try {
      traffic = [];
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      const errors = [];
      const outside = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('request', (req) => {
        if (!req.url().startsWith(url)) outside.push(req.url());
      });
      await page.addInitScript(() => {
        window.cspErrors = [];
        window.played = [];
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
          window.played.push({
            seconds: this.buffer.duration,
            loop: this.loop,
          });
          window.playContext = this.context;
          return start.apply(this, args);
        };
        document.addEventListener('securitypolicyviolation', (e) =>
          window.cspErrors.push(e.blockedURI),
        );
      });
      const start = performance.now();
      await page.goto(url);
      await page.getByTestId('new-game').waitFor();
      const coverMs = performance.now() - start;
      await page.getByTestId('new-game').click();
      const a = page.locator('[data-letter=A]');
      await a.waitFor();
      const usableBytes = bytes(),
        usableMs = performance.now() - start;
      await a.evaluate((el) =>
        el.addEventListener(
          'pointerdown',
          () => {
            const t = performance.now();
            requestAnimationFrame(() => {
              window.ack = performance.now() - t;
            });
          },
          { once: true },
        ),
      );
      await a.click();
      await page.waitForFunction(() => window.ack !== undefined);
      assert.equal(
        await page.locator('.thread-budget strong').textContent(),
        '11',
      );
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
      });
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      const fullBytes = bytes();
      const cache = await page.evaluate(async () => {
        const cache = await caches.open(
          (await caches.keys()).find((k) =>
            k.startsWith('small-worlds-19-wordweft-'),
          ),
        );
        const keys = await cache.keys();
        let size = 0;
        for (const key of keys)
          size += (await (await cache.match(key)).arrayBuffer()).byteLength;
        return {
          files: keys.length,
          bytes: size,
          scope: (await navigator.serviceWorker.getRegistration()).scope,
        };
      });
      const ackMs = await page.evaluate(() => window.ack);
      const samples = await page.evaluate(async () => {
        const times = [], commits = [], idle = [];
        let last = performance.now();
        const token = document.querySelector('[data-letter]:not([disabled])');
        // Delivered event to next rAF with the corresponding preview in the DOM.
        // Browser composition / display scanout are outside this measurement.
        for (let i = 0; i < 32; i++) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          const t = performance.now();
          idle.push(t-last);
          token.dispatchEvent(
            new PointerEvent('pointerdown', {
              bubbles: true,
              pointerType: 'touch',
              pointerId: 7,
            }),
          );
          await Promise.resolve();
          if (
            document.querySelector('.preview-letter')?.textContent !==
            token.dataset.letter
          )
            throw Error('Missing preview');
          commits.push(performance.now()-t);
          await new Promise(resolve=>requestAnimationFrame(resolve));
          last=performance.now();
          times.push(last-t);
          token.dispatchEvent(
            new PointerEvent('pointercancel', {
              bubbles: true,
              pointerType: 'touch',
              pointerId: 7,
            }),
          );
        }
        for (const series of [times, commits, idle]) series.sort((a,b)=>a-b);
        return {
          count: times.length,
          domCommitP95: commits[30],
          pairedIdleFrameP95: idle[30],
          median: times[16],
          p95: times[30],
          maximum: times[31],
        };
      });
      await page.waitForFunction(
        () => window.played.filter((s) => s.loop).length === 2,
      );
      const played = await page.evaluate(() => window.played);
      assert.ok(played.some((s) => s.loop && Math.round(s.seconds) === 40));
      assert.ok(played.some((s) => s.loop && Math.round(s.seconds) === 50));
      assert.ok(played.some((s) => !s.loop));
      await page.getByTestId('pause').click();
      await page.waitForFunction(
        () => window.playContext?.state === 'suspended',
      );

      await context.setOffline(true);
      await page.reload();
      await page.getByTestId('continue').click();
      await page.getByTestId('check').click();
      assert.equal(
        await page.locator('.thread-budget strong').textContent(),
        '10',
      );
      const csp = await page.evaluate(() => window.cspErrors);
      assert.deepEqual(errors, []);
      assert.deepEqual(csp, []);
      assert.deepEqual(outside, []);
      const output = join(game, 'evidence/studio');
      await mkdir(output, { recursive: true });
      await writeFile(
        join(output, 'scoped-' + name + '.json'),
        JSON.stringify(
          {
            name,
            version: browser.version(),
            coverMs,
            usableMs,
            usableBytes,
            fullBytes,
            ackMs,
            warmPreview: samples,
            played,
            cache,
            errors,
            csp,
            outside,
            traffic,
          },
          null,
          2,
        ),
      );
      console.log(name, { usableMs, usableBytes, fullBytes, ackMs, cache });
    } finally {
      await browser.close();
    }
  }
} finally {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
}
