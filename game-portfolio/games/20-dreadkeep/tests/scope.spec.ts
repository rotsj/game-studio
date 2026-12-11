import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { finalizeGame } from '../../../tools/arcade-build.mjs';

test('assembled game installs below its public path and resumes offline across all siege modes', async ({
  page,
  context,
}, info) => {
  test.setTimeout(120000);
  const directory = await mkdtemp(join(tmpdir(), 'dreadkeep-scope-'));
  const slug = '20-dreadkeep',
    scope = '/games/dreadkeep/';
  const csp = (await readFile('public/_headers', 'utf8'))
    .split('Content-Security-Policy: ')[1]
    .split('\n')[0];
  await cp('dist', directory, { recursive: true });
  const [worker, nav, updates] = await Promise.all(
    ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map((file) =>
      readFile('../../arcade/' + file, 'utf8'),
    ),
  );
  await finalizeGame(directory, { slug }, worker, nav, updates);
  const mime: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.ogg': 'audio/ogg',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
  };
  let bytes = 0,
    responses = 0;
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname;
    if (!path.startsWith(scope)) {
      res.writeHead(404).end();
      return;
    }
    const file = path.slice(scope.length) || 'index.html';
    try {
      const data = await readFile(join(directory, file));
      res.once('finish', () => {
        bytes += data.length;
        responses++;
      });
      res
        .writeHead(200, {
          'Content-Type': mime[extname(file)] || 'text/plain',
          'Content-Security-Policy': csp,
          'Cache-Control': 'no-cache',
        })
        .end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  try {
    await page.addInitScript(() => {
      (window as any).violations = [];
      document.addEventListener('securitypolicyviolation', (e) =>
        (window as any).violations.push(e.blockedURI),
      );
    });
    const url = `http://127.0.0.1:${port}${scope}`;
    const start = Date.now();
    await page.goto(url);
    await page.getByTestId('new-game').click();
    const firstAction = { bytes, responses, ms: Date.now() - start };
    await expect(page.locator('canvas[data-ready]')).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
    const ready = { bytes, responses, ms: Date.now() - start };
    await writeFile(
      `evidence/${info.project.name}-install.json`,
      JSON.stringify({ firstAction, ready }),
    );
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const urls = await page.evaluate(async () => {
      const cache = await caches.open((await caches.keys()).find((k) => k.includes('dreadkeep'))!);
      return (await cache.keys()).map((req) => new URL(req.url).pathname);
    });
    expect(urls.every((path) => path.startsWith(scope))).toBe(true);
    expect(urls.filter((path) => path.endsWith('.ogg'))).toHaveLength(72);
    await context.setOffline(true);
    for (const mode of ['new', 'daily', 'rogue']) {
      await page.goto(url);
      await page.locator(`[data-action="${mode}"]`).click();
      await expect(page.locator('canvas[data-ready]')).toBeVisible();
      await page.getByTestId('release').click();
      await expect.poll(() => page.locator('[data-live-spawn]').innerText()).not.toMatch(/^0\//);
      await page.getByTestId('pause').click();
      await page.reload();
      await page.getByTestId('continue').click();
      await expect(page.locator('canvas[data-ready]')).toBeVisible();
      expect(await page.evaluate(() => (window as any).__dreadkeep.state().phase)).toBe('wave');
      expect(await page.evaluate(() => (window as any).violations)).toEqual([]);
    }
  } finally {
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { force: true, recursive: true });
  }
});
test('local score, ambience and foley decode at their declared lengths', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/');
  const failed = await page.evaluate(async () => {
    const c = new AudioContext(),
      bad: string[] = [];
    const rows = Object.entries(await fetch('./theatre/sound/cues.json').then((r) => r.json())) as [
      string,
      { samples48k: number; channels: number },
    ][];
    for (const [key, m] of rows) {
      const a = await c.decodeAudioData(
        await fetch(`./theatre/sound/${key}.ogg`).then((r) => r.arrayBuffer()),
      );
      if (a.numberOfChannels !== m.channels || Math.abs(a.duration - m.samples48k / 48000) > 0.012)
        bad.push(key);
    }
    await c.close();
    return bad;
  });
  expect(failed).toEqual([]);
});
