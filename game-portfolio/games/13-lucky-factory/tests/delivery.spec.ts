import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
// Exercise the same assembler used to ship the arcade, copying only this game.
import { finalizeGame } from '../../../tools/arcade-build.mjs';

const route = '/games/lucky-factory/';
const mime: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.ogg': 'audio/ogg',
  '.txt': 'text/plain',
};

for (const [width, height] of [
  [390, 844],
  [1280, 720],
]) {
  test(`assembled workshop pays a complete contract offline at ${width}px`, async ({
    page,
    context,
  }, info) => {
    test.setTimeout(120000);
    await mkdir('.cache', { recursive: true });
    const tmp = await mkdtemp(resolve('.cache/assembled-'));
    const dir = resolve(tmp, 'games/lucky-factory');
    await cp('dist', dir, { recursive: true });
    const arcade = '../../arcade/';
    const [worker, nav, updates] = await Promise.all(
      ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map(
        (n) => readFile(arcade + n, 'utf8'),
      ),
    );
    await finalizeGame(dir, { slug: '13-lucky-factory' }, worker, nav, updates);
    const headers = await readFile('public/_headers', 'utf8');
    const policy = headers.split('Content-Security-Policy: ')[1].split('\n')[0];
    let served = 0;
    const server = createServer(async (req, res) => {
      const url = new URL(req.url!, 'http://127.0.0.1');
      const name =
        url.pathname === route
          ? 'index.html'
          : url.pathname.slice(route.length);
      const file = resolve(dir, name);
      if (!url.pathname.startsWith(route) || !file.startsWith(dir + sep)) {
        res.writeHead(404).end();
        return;
      }
      try {
        const body = await readFile(file);
        served += body.length;
        res
          .writeHead(200, {
            'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
            'Content-Security-Policy': policy,
            'X-Content-Type-Options': 'nosniff',
          })
          .end(body);
      } catch {
        res.writeHead(404).end();
      }
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw Error('Missing fixture port');
    const url = `http://127.0.0.1:${addr.port}${route}`;
    const failures: string[] = [];
    page.on('pageerror', (e) => failures.push(e.message));
    await page.addInitScript(() =>
      document.addEventListener('securitypolicyviolation', (e) => {
        document.documentElement.dataset.blocked = e.blockedURI;
      }),
    );
    try {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('new-game')).toBeVisible();
      const coldBytes = served,
        menuMs = await page.evaluate(() => performance.now());
      await page
        .getByRole('button', { name: 'Daily shift', exact: true })
        .click();
      const read = () =>
        page.evaluate(() => JSON.parse(localStorage.getItem('lucky-factory')!));
      const opening = await read();
      expect(opening.run.mode).toBe('daily');
      expect(opening.run.starter).toBe(opening.run.seed % 6);
      expect(opening.run.scenario).toBe(opening.run.seed % 12);
      await page.locator('[data-draft]').first().click();
      expect((await read()).run.bag).toHaveLength(7);
      const bytesAtDraft = served,
        firstDraftMs = await page.evaluate(() => performance.now());
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
      });
      await expect
        .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
        .toBe(true);
      const installed = await page.evaluate(async () => {
        const name = (await caches.keys()).find((k) =>
          k.startsWith('small-worlds-13-lucky-factory-'),
        )!;
        const cache = await caches.open(name),
          keys = await cache.keys();
        const sizes = await Promise.all(
          keys.map(
            async (k) =>
              (await (await cache.match(k))!.arrayBuffer()).byteLength,
          ),
        );
        return {
          urls: keys.map((k) => k.url),
          bytes: sizes.reduce((a, b) => a + b, 0),
        };
      });
      const offlineReadyBytes = served;
      expect(installed.urls.every((k) => k.startsWith(url))).toBe(true);
      expect(installed.urls.length).toBeLessThanOrEqual(160);
      expect(installed.bytes).toBeLessThanOrEqual(15 * 1048576);
      expect(bytesAtDraft).toBeLessThanOrEqual(9 * 1048576);
      await context.setOffline(true);
      await page.reload();
      await page.getByTestId('continue').click();
      if (width === 390) {
        const clips = (await readdir('public/audio')).filter((n) =>
          n.endsWith('.ogg'),
        );
        expect(clips).toHaveLength(41);
        const durations = await page.evaluate(async (names) => {
          const decoder = new OfflineAudioContext(1, 1, 24000),
            result: Record<string, number> = {};
          for (const name of names) {
            const b = await decoder.decodeAudioData(
              await (await fetch('./audio/' + name)).arrayBuffer(),
            );
            result[name] = b.duration;
          }
          return result;
        }, clips);
        for (const [id, duration] of Object.entries(durations)) {
          if (id.startsWith('shift')) expect(duration).toBeCloseTo(45, 1);
          else if (id === 'room.ogg') expect(duration).toBeCloseTo(60, 1);
          else expect(duration).toBeGreaterThan(0.1);
        }
      }
      for (let i = 0; i < 4; i++) {
        if (i > 0) await page.locator('[data-draft]').first().click();
        await page.getByTestId('spin').click();
      }
      const paid = await read();
      expect(paid.run.paid.length).toBe(1);
      expect(paid.receipt.records.at(-1)).toMatchObject({
        kind: 'rent',
        coins: -paid.run.paid[0],
      });
      await page.getByTestId('pause').click();
      await page.getByTestId('restart').click();
      expect((await read()).run).toEqual(opening.run);
      expect(
        await page.locator('html').getAttribute('data-blocked'),
      ).toBeNull();
      expect(failures).toEqual([]);
      await mkdir('evidence', { recursive: true });
      await writeFile(
        `evidence/${info.project.name}-offline-${width}.json`,
        JSON.stringify(
          {
            coldBytes,
            menuMs,
            bytesAtDraft,
            firstDraftMs,
            offlineReadyBytes,
            cacheBytes: installed.bytes,
            cacheFiles: installed.urls.length,
          },
          null,
          2,
        ),
      );
    } finally {
      await context.setOffline(false);
      await page.goto('about:blank');
      await new Promise<void>((r) => server.close(() => r()));
      await rm(tmp, { recursive: true, force: true });
    }
  });
}
