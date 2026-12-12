import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { game } from './helpers/browser';

test('an interrupted asset upgrade keeps the previous kitchen and an unrelated cache offline', async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  let upgrading = false;
  const dir = resolve('dist');
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://fixture').pathname;
    if (upgrading && path === '/bistro/grill-pass.webp') {
      res.writeHead(503).end();
      return;
    }
    try {
      const file = join(dir, path === '/' ? 'index.html' : path);
      if (!file.startsWith(dir + '/')) throw Error('path');
      let bytes = await readFile(file);
      if (upgrading && path === '/sw.js')
        bytes = Buffer.from(
          bytes.toString().replace(/CACHE=PREFIX\+"[^"]+"/, 'CACHE=PREFIX+"interrupted"'),
        );
      const types: Record<string, string> = {
        '.html': 'text/html',
        '.js': 'application/javascript',
        '.css': 'text/css',
        '.webp': 'image/webp',
        '.m4a': 'audio/mp4',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.webmanifest': 'application/manifest+json',
      };
      res
        .writeHead(200, {
          'Content-Type': types[extname(file)] ?? 'application/json',
          'Cache-Control': 'no-cache',
        })
        .end(bytes);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  try {
    const port = (server.address() as { port: number }).port;
    await page.goto('http://127.0.0.1:' + port);
    await page.locator('[data-a=endless]').click();
    await page.locator('[data-a=wait]').click();
    const state = await game(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const cacheName = await page.evaluate(async () => {
      const sentinel = await caches.open('other-title-remaster-probe');
      await sentinel.put('./sentinel', new Response('kept'));
      return (await caches.keys()).find((k) => k.startsWith('saffron-shift-'));
    });
    upgrading = true;
    const result = await page.evaluate(async () => {
      const reg = (await navigator.serviceWorker.getRegistration())!;
      const done = new Promise<string>((resolve) =>
        reg.addEventListener(
          'updatefound',
          () => {
            const worker = reg.installing!;
            worker.addEventListener('statechange', () => {
              if (worker.state === 'redundant' || worker.state === 'installed')
                resolve(worker.state);
            });
          },
          { once: true },
        ),
      );
      await reg.update();
      return done;
    });
    expect(result).toBe('redundant');
    const names = await page.evaluate(() => caches.keys());
    expect(names).toContain(cacheName);
    expect(names).not.toContain('saffron-shift-interrupted');
    await context.setOffline(true);
    await page.reload();
    await page.locator('[data-a=continue]').click();
    expect(await game(page)).toEqual(state);
    expect(
      await page.evaluate(async () =>
        (await (await caches.open('other-title-remaster-probe')).match('./sentinel'))!.text(),
      ),
    ).toBe('kept');
  } finally {
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise<void>((done) => server.close(() => done()));
  }
});
