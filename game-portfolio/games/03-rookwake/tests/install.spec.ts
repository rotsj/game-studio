import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';

test('incomplete media installation reports the failed download and retries from the same save', async ({
  page,
  context,
}) => {
  let incomplete = true;
  const mime: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ttf': 'font/ttf',
    '.ogg': 'audio/ogg',
  };
  const server = createServer(async (req, res) => {
    const file = new URL(req.url!, 'http://localhost').pathname;
    try {
      const data = await readFile(join('dist', file === '/' ? 'index.html' : file));
      res.setHeader(
        'content-type',
        mime[extname(file)] || (file === '/' ? 'text/html' : 'text/plain'),
      );
      res.setHeader('cache-control', 'no-store');
      res.end(
        incomplete && file === '/audio/rough.ogg' ? Buffer.from('Incomplete download') : data,
      );
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Fixture port missing');
  try {
    await page.goto(`http://127.0.0.1:${address.port}/`);
    await expect(page.locator('#platform-notice')).toHaveText(/Offline download incomplete/);
    await page.locator('[data-cell="2,3"]').press('Enter');
    incomplete = false;
    await page.reload();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await page.locator('[data-cell="4,3"]').press('Enter');
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem('rookwake-save')!).state.score),
    ).toBe(300);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((ok) => server.close(() => ok()));
  }
});
