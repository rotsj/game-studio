import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { finalizeGame } from '../../../tools/arcade-build.mjs';

test('installs the assembled studio subpath, decodes every sound and plays campaign and daily offline', async ({
  page,
  context,
}, info) => {
  test.setTimeout(120000);
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp('.cache/assembled-');
  await cp('dist', dir, { recursive: true });
  const arcade = '../../arcade/';
  const [template, navigation, updates] = await Promise.all(
    ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map(
      (p) => readFile(arcade + p, 'utf8'),
    ),
  );
  const scope = '/games/tint-tactics/';
  const version = await finalizeGame(
    dir,
    { slug: '16-tint-tactics' },
    template,
    navigation,
    updates,
  );
  const csp = (await readFile('public/_headers', 'utf8'))
    .split('Content-Security-Policy: ')[1]
    .split('\n')[0];
  const mime: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.ogg': 'audio/ogg',
    '.txt': 'text/plain',
  };
  const requests: { name: string; bytes: number }[] = [];
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname;
    if (path === '/site-build.json') {
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ version: 'test', games: [version] }));
      return;
    }
    if (!path.startsWith(scope)) {
      res.writeHead(404).end();
      return;
    }
    const name = path.slice(scope.length) || 'index.html';
    try {
      const data = await readFile(join(dir, name));
      requests.push({ name, bytes: data.length });
      res
        .writeHead(200, {
          'Content-Security-Policy': csp,
          'X-Content-Type-Options': 'nosniff',
          'Content-Type': mime[extname(name)] ?? 'application/octet-stream',
        })
        .end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  const url = 'http://127.0.0.1:' + port + scope;
  try {
    await page.addInitScript(() => {
      (window as any).violations = [];
      document.addEventListener('securitypolicyviolation', (e) =>
        (window as any).violations.push(e.blockedURI),
      );
    });
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(url);
    await page.getByTestId('new-game').waitFor();
    const early = requests.reduce((n, r) => n + r.bytes, 0);
    await page.getByTestId('new-game').click();
    await page.locator('[data-dir=up]').click();
    const first = await page.evaluate(() => performance.now());
    const firstBytes = requests.reduce((n, r) => n + r.bytes, 0);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);
    const cold = requests.reduce((n, r) => n + r.bytes, 0);
    const budget = await page.evaluate(async () => {
      const keys = await caches.keys();
      const cache = await caches.open(
        keys.find((k) => k.includes('tint-tactics'))!,
      );
      const entries = await cache.keys();
      const sizes = await Promise.all(
        entries.map(
          async (e) => (await (await cache.match(e))!.arrayBuffer()).byteLength,
        ),
      );
      return {
        files: entries.length,
        bytes: sizes.reduce((a, b) => a + b, 0),
        urls: entries.map((e) => new URL(e.url).pathname),
      };
    });
    expect(budget.urls.every((s) => s.startsWith(scope))).toBe(true);
    expect(early).toBeLessThanOrEqual(4 * 1048576);
    expect(budget.files).toBeLessThanOrEqual(90);
    expect(budget.bytes).toBeLessThanOrEqual(7 * 1048576);
    await context.setOffline(true);
    await page.reload();
    await page.getByTestId('continue').click();
    await page.locator('[data-action=undo]').click();
    await page.locator('[data-action=hint]').click();
    await expect(page.locator('.direction-pad .hinted')).toHaveCount(1);
    await page.getByTestId('pause').click();
    await page.locator('[data-action=home]').click();
    await page.locator('[data-action=daily]').click();
    await expect(page.locator('.heading')).toContainText('Daily');
    const beforeHint = await page.evaluate(
      () => JSON.parse(localStorage.getItem('tint-tactics-save')!).run,
    );
    await page.locator('[data-action=hint]').click();
    await expect(page.locator('.hint-line')).toContainText(/Try|No route/, {
      timeout: 35000,
    });
    expect(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem('tint-tactics-save')!).run,
      ),
    ).toEqual(beforeHint);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('[data-dir=up]').click();
    const decoded = await page.evaluate(
      async (paths) => {
        const ac = new OfflineAudioContext(1, 1, 48000);
        const result = [];
        for (const path of paths) {
          const buffer = await ac.decodeAudioData(
            await (await fetch(path)).arrayBuffer(),
          );
          result.push({
            name: path.split('/').pop(),
            seconds: buffer.duration,
            channels: buffer.numberOfChannels,
          });
        }
        return result;
      },
      budget.urls.filter((n) => n.endsWith('.ogg')),
    );
    expect(decoded).toHaveLength(30);
    expect(
      decoded
        .filter((d) => d.name?.startsWith('music-'))
        .every((d) => Math.abs(d.seconds - 35) < 0.03),
    ).toBe(true);
    expect(
      decoded
        .filter((d) => d.name?.startsWith('paper-'))
        .every((d) => Math.abs(d.seconds - 45) < 0.03),
    ).toBe(true);
    expect(await page.evaluate(() => (window as any).violations)).toEqual([]);
    await mkdir('evidence/remaster', { recursive: true });
    await writeFile(
      'evidence/remaster/' + info.project.name + '-delivery.json',
      JSON.stringify(
        {
          firstVisibleResponseBodies: early,
          firstActionMs: first,
          firstActionResponseBodies: firstBytes,
          repeatedFetches:
            requests.length - new Set(requests.map((r) => r.name)).size,
          coldResponseBodies: cold,
          cachedFiles: budget.files,
          cachedBytes: budget.bytes,
          decoded,
        },
        null,
        2,
      ),
    );
  } finally {
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
});
