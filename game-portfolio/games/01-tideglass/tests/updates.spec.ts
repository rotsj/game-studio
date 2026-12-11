import { test, expect } from './muted-browser';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
test('waiting updates preserve play and saves; missing cache entries repair online', async ({
  page,
  context,
}) => {
  const dist = resolve('dist');
  let revision = false;
  let corruptAsset = false;
  const mime: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
  };
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url!, 'http://localhost').pathname;
      const file = join(dist, path === '/' ? 'index.html' : path);
      if (!file.startsWith(dist + '/')) {
        res.writeHead(403).end();
        return;
      }
      let data = await readFile(file);
      if (corruptAsset && path === '/icon-192.png') data = Buffer.from('corrupt deployment');
      if (path === '/sw.js' && revision)
        data = Buffer.from(
          data.toString().replace(/CACHE=PREFIX\+"[^"]+"/, 'CACHE=PREFIX+"qa-next"'),
        );
      res.setHeader('Content-Type', mime[extname(file)] ?? 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      );
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('No fixture port');
  const url = `http://127.0.0.1:${address.port}`;
  try {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await page.getByTestId('new-game').click();
    const lesson = page.getByTestId('tutorial-start');
    if (await lesson.count()) {
      if (await lesson.isDisabled()) {
        for (const item of await page.locator('[data-action=lesson],[data-try]').all())
          await item.click();
      }
      await lesson.click();
    }
    await expect(page.getByTestId('game-board')).toBeVisible();
    await page.evaluate(() => {
      localStorage.setItem('qa-update-sentinel', 'still here');
      (window as unknown as Record<string, unknown>).qaMarker = 'active session';
    });
    const originalCaches = await page.evaluate(async () => {
      await caches.open('another-game-qa');
      return (await caches.keys()).sort();
    });
    revision = true;
    corruptAsset = true;
    const failedState = await page.evaluate(async () => {
      const registration = (await navigator.serviceWorker.getRegistration())!;
      await registration.update();
      const worker = registration.installing;
      if (!worker) return 'missing';
      if (worker.state !== 'redundant') {
        await new Promise<void>((resolve) => worker.addEventListener('statechange', () => {
          if (worker.state === 'redundant') resolve();
        }));
      }
      return worker.state;
    });
    expect(failedState).toBe('redundant');
    expect((await page.evaluate(() => caches.keys())).sort()).toEqual(originalCaches);
    expect(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting)).toBe(false);
    await page.evaluate(() => caches.delete('another-game-qa'));
    corruptAsset = false;
    await page.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration();
      await r!.update();
    });
    await expect
      .poll(() =>
        page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting),
      )
      .toBe(true);
    expect(await page.evaluate(() => (window as unknown as Record<string, unknown>).qaMarker)).toBe(
      'active session',
    );
    const oldCaches = await page.evaluate(() =>
      caches.keys().then((keys) => keys.filter((k) => !k.endsWith('qa-next'))),
    );
    await page.goto('about:blank');
    const after = await context.newPage();
    await after.goto(url);
    await after.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect
      .poll(() =>
        after.evaluate(() => caches.keys().then((keys) => keys.some((k) => k.endsWith('qa-next')))),
      )
      .toBe(true);
    await expect
      .poll(() =>
        after.evaluate(
          (old) => caches.keys().then((keys) => keys.every((k) => !old.includes(k))),
          oldCaches,
        ),
      )
      .toBe(true);
    expect(await after.evaluate(() => localStorage.getItem('qa-update-sentinel'))).toBe(
      'still here',
    );
    const repaired = await after.evaluate(async () => {
      const name = (await caches.keys()).find((k) => k.endsWith('qa-next'))!;
      const cache = await caches.open(name);
      const req = (await cache.keys()).find((r) => r.url.includes('icon-192.png'))!;
      await cache.delete(req);
      const response = await fetch(req.url);
      return response.ok && !!(await cache.match(req));
    });
    expect(repaired).toBe(true);
    const recoveredCorruption = await after.evaluate(async () => {
      const name = (await caches.keys()).find((k) => k.endsWith('qa-next'))!;
      const cache = await caches.open(name);
      const req = (await cache.keys()).find((r) => r.url.includes('icon-192.png'))!;
      await cache.put(
        req,
        new Response('broken icon', { headers: { 'Content-Type': 'image/png' } }),
      );
      const repaired = await fetch(req.url);
      return repaired.ok && (await repaired.arrayBuffer()).byteLength > 100;
    });
    expect(recoveredCorruption).toBe(true);

    expect(errors).toEqual([]);
    await after.close();
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
