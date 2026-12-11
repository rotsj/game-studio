import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { cp, mkdir, mkdtemp, writeFile, readFile, rm, stat } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { finalizeGame } from '../../../tools/arcade-build.mjs';

test('assembled route installs its own game under production CSP and resumes offline', async ({
  page,
  context,
}, info) => {
  await mkdir('evidence', { recursive: true });
  const scope = '/games/rookwake/';
  const root = await mkdtemp(resolve('evidence', info.project.name + '-arcade-'));
  await mkdir(root + scope, { recursive: true });
  await cp('dist', root + scope, { recursive: true });
  const template = await readFile('../../arcade/game-service-worker.js', 'utf8');
  const nav = await readFile('../../arcade/game-navigation.js', 'utf8');
  const updates = await readFile('../../arcade/public/updates.js', 'utf8');
  await finalizeGame(root + scope, { slug: '03-rookwake' }, template, nav, updates);
  const csp = (await readFile('public/_headers', 'utf8')).match(
    /Content-Security-Policy: (.+)/,
  )![1];
  const mime: Record<string, string> = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.webmanifest': 'application/manifest+json',
    '.json': 'application/json',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ttf': 'font/ttf',
    '.ogg': 'audio/ogg',
    '.txt': 'text/plain',
  };
  const requests: { name: string; bytes: number }[] = [];
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url!, 'http://localhost').pathname;
    if (!pathname.startsWith(scope)) {
      res.writeHead(404).end();
      return;
    }
    const file = resolve(root, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''));
    try {
      const body = await readFile(file);
      res.setHeader('content-type', mime[extname(file)] || 'application/octet-stream');
      res.setHeader('content-security-policy', csp);
      res.setHeader('cache-control', 'no-store');
      res.setHeader('x-content-type-options', 'nosniff');
      res.end(body);
      requests.push({ name: pathname, bytes: body.length });
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Fixture port missing');
  try {
    const url = `http://127.0.0.1:${address.port}${scope}`;
    const violations: string[] = [],
      external: string[] = [];
    const total = () => requests.reduce((n, r) => n + r.bytes, 0);
    page.on('console', (msg) => {
      if (
        msg.text().includes('Content Security Policy') ||
        msg.text().includes('securitypolicyviolation')
      )
        violations.push(msg.text());
    });
    page.on('request', (req) => {
      if (!req.url().startsWith(url)) external.push(req.url());
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('game-board').waitFor({ state: 'visible' });
    const bytesAtBoard = total();
    await page.locator('[data-cell="2,3"]').press('Enter');
    const firstPickup = await page.evaluate(
      () => JSON.parse(localStorage.getItem('rookwake-save')!).state,
    );
    expect(firstPickup).toMatchObject({ rescued: 1, turn: 1, score: 100 });
    const bytesAtFirstPickup = total();
    expect(bytesAtFirstPickup).toBeLessThanOrEqual(3.5 * 1024 * 1024);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const cached = await page.evaluate(async () => {
      const key = (await caches.keys()).find((k) => k.startsWith('small-worlds-03-rookwake-'))!;
      const cache = await caches.open(key),
        items = await cache.keys();
      let bytes = 0;
      for (const item of items)
        bytes += (await (await cache.match(item))!.arrayBuffer()).byteLength;
      return { files: items.length, bytes, scope: (await navigator.serviceWorker.ready).scope };
    });
    const installBytes = total(),
      duplicateRequests = requests.length - new Set(requests.map((r) => r.name)).size;
    expect(cached.scope).toBe(url);
    expect(cached.bytes).toBeLessThan(8 * 1024 * 1024);
    expect(cached.files).toBeLessThanOrEqual(105);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.watch-title img')).toBeVisible();
    await page.locator('[data-cell="4,3"]').press('Enter');
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem('rookwake-save')!).state),
    ).toMatchObject({ rescued: 2, turn: 2, score: 300 });
    await page.getByTestId('chart').click();
    await expect(
      page.getByRole('link', { name: 'Back to the Small Worlds game library' }),
    ).toBeVisible();
    const manifest = await page.evaluate(
      async () => await (await fetch('./manifest.webmanifest')).json(),
    );
    expect(manifest.id).toBe(scope);
    expect(violations).toEqual([]);
    expect(external).toEqual([]);
    await writeFile(
      `evidence/${info.project.name}-install.json`,
      JSON.stringify(
        {
          bytesAtBoard,
          bytesAtFirstPickup,
          installBytes,
          duplicateRequests,
          cached,
          worker: (await stat(root + scope + 'sw.js')).size,
        },
        null,
        2,
      ),
    );
  } finally {
    server.closeAllConnections();
    await new Promise<void>((ok) => server.close(() => ok()));
    await rm(root, { recursive: true, force: true });
  }
});
