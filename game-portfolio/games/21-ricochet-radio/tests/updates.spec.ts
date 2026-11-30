import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';

test('waiting SW update preserves play, repairs cache, and reloads offline', async ({
  page,
  context,
}) => {
  const dist = resolve('dist');
  let revision = false;
  const mime: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json',
  };
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url!, 'http://x').pathname;
      if (path === '/index.html') {
        res.writeHead(302, { Location: '/' }).end();
        return;
      }
      const file = join(dist, path === '/' ? 'index.html' : path);
      if (!file.startsWith(dist + '/')) throw Error('path');
      let data = await readFile(file);
      if (path === '/sw.js' && revision)
        data = Buffer.from(
          data.toString().replace(/CACHE=PREFIX\+"[^"]+"/, 'CACHE=PREFIX+"qa-next"'),
        );
      res.setHeader('Content-Type', mime[extname(file)] ?? 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('fixture');
  const url = `http://127.0.0.1:${address.port}`;
  try {
    await page.goto(url);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await page.getByTestId('new-game').click();
    await page.getByRole('button', { name: 'TAP A FLIPPER' }).click();
    await page.getByTestId('tutorial-start').click();
    await expect(page.getByTestId('game-board')).toBeVisible();
    await page.evaluate(() => localStorage.setItem('qa-update-sentinel', 'still here'));
    revision = true;
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.getRegistration())!.update();
    });
    await expect
      .poll(() =>
        page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting),
      )
      .toBe(true);
    await page.goto('about:blank');
    const after = await context.newPage();
    await after.goto(url);
    await after.evaluate(() => navigator.serviceWorker.ready);
    await after.reload();
    await expect.poll(() => after.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await expect
      .poll(() =>
        after.evaluate(() =>
          caches.keys().then((keys) => keys.some((key) => key.endsWith('qa-next'))),
        ),
      )
      .toBe(true);
    expect(await after.evaluate(() => localStorage.getItem('qa-update-sentinel'))).toBe(
      'still here',
    );
    const repaired = await after.evaluate(async () => {
      const name = (await caches.keys()).find((key) => key.endsWith('qa-next'))!;
      const cache = await caches.open(name);
      const req = (await cache.keys()).find((r) => r.url.includes('icon-192.png'))!;
      await cache.delete(req);
      const response = await fetch(req.url);
      return response.ok && !!(await cache.match(req));
    });
    expect(repaired).toBe(true);
    const recoveredCorruption = await after.evaluate(async () => {
      const name = (await caches.keys()).find((key) => key.endsWith('qa-next'))!;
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
    await context.setOffline(true);
    await after.reload();
    await expect(after.getByTestId('new-game')).toBeVisible();
    await context.setOffline(false);
    await after.close();
  } finally {
    await new Promise<void>((ok) => server.close(() => ok()));
  }
});
