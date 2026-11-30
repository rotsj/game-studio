import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
test('waiting updates preserve session, repair missing/corrupt cache, and reload offline', async ({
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
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw Error('fixture');
  const url = `http://127.0.0.1:${addr.port}`;
  try {
    await page.goto(url);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await page.locator('[data-a=new]').click();
    await page.locator('[data-a=practice-dispatch]').click();
    await page.locator('[data-a=practice-toggle]').click();
    await page.locator('[data-a=start]').click();
    await expect(page.locator('.rail')).toBeVisible();
    const saved = await page.evaluate(() => localStorage.getItem('junction-bloom-save'));
    await page.evaluate(() => localStorage.setItem('qa-session', 'kept'));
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
        after.evaluate(() => caches.keys().then((k) => k.some((x) => x.endsWith('qa-next')))),
      )
      .toBe(true);
    expect(await after.evaluate(() => localStorage.getItem('qa-session'))).toBe('kept');
    expect(await after.evaluate(() => localStorage.getItem('junction-bloom-save'))).toBe(saved);
    const repaired = await after.evaluate(async () => {
      const n = (await caches.keys()).find((x) => x.endsWith('qa-next'))!,
        c = await caches.open(n),
        r = (await c.keys()).find((q) => q.url.includes('icon-192.png'))!;
      await c.delete(r);
      const response = await fetch(r.url);
      return response.ok && !!(await c.match(r));
    });
    expect(repaired).toBe(true);
    const corrupt = await after.evaluate(async () => {
      const n = (await caches.keys()).find((x) => x.endsWith('qa-next'))!,
        c = await caches.open(n),
        r = (await c.keys()).find((q) => q.url.includes('icon-192.png'))!;
      await c.put(r, new Response('bad'));
      const response = await fetch(r.url);
      return response.ok && (await response.arrayBuffer()).byteLength > 100;
    });
    expect(corrupt).toBe(true);
    await context.setOffline(true);
    await after.reload();
    await expect(after.getByRole('button', { name: 'START CAMPAIGN' })).toBeVisible();
    await context.setOffline(false);
    await after.close();
  } finally {
    await new Promise<void>((ok) => server.close(() => ok()));
  }
});
