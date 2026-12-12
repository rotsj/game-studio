import { test, expect, type Page } from '@playwright/test';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { finalizeGame } from '../../../tools/arcade-build.mjs';
import { act, fresh, policyRoute, stats, type City } from '../src/city';

const route = '/games/sunward-city/';
const read = (p: Page) =>
  p.evaluate(() => JSON.parse(localStorage.getItem('sunward-city')!).city as City);
const point = (p: Page, i: number) =>
  p.evaluate(
    (i) =>
      (
        window as unknown as { __sunward: { project: (i: number) => { x: number; y: number } } }
      ).__sunward.project(i),
    i,
  );

for (const renderer of ['webgl', 'canvas2d']) {
  test(`old saves, entrance, cancellation and offline monthly parity in ${renderer}`, async ({
    page,
    context,
  }, info) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (renderer === 'canvas2d')
      await page.addInitScript(() => {
        const previous = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (name: string, ...args: never[]) {
          return /^webgl/.test(name) ? null : previous.call(this, name, ...args);
        } as typeof HTMLCanvasElement.prototype.getContext;
      });
    const before = fresh(0, renderer === 'webgl' ? 'daily' : 'campaign');
    await page.goto('/');
    await page.evaluate((city) => {
      localStorage.setItem(
        'sunward-city',
        JSON.stringify({
          v: 3,
          city,
          audio: { music: false, sfx: false, reducedMotion: true },
          seen: true,
          cleared: Array(36).fill(false),
          best: Array(36).fill(0),
          recorded: false,
          months: 0,
          losses: 0,
          daily: {},
        }),
      );
    }, before);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload();
    await page.getByTestId('continue').click();
    const canvas = page.getByTestId('city-canvas');
    await expect(canvas).toHaveAttribute('data-renderer', renderer);
    const q = await point(page, 30);
    if (renderer === 'webgl') {
      const rotate = page.getByRole('button', { name: 'Rotate city' });
      await rotate.click();
      expect(Math.abs((await point(page, 30)).x - q.x)).toBeGreaterThan(10);
      for (let turn = 0; turn < 3; turn++) await rotate.click();
      const restored = await point(page, 30);
      expect(restored.x).toBeCloseTo(q.x, 3);
      expect(restored.y).toBeCloseTo(q.y, 3);
    }
    expect(await page.evaluate((p) => document.elementFromPoint(p.x, p.y)?.tagName, q)).toBe('CANVAS');
    await page.mouse.move(q.x, q.y);
    await page.mouse.down();
    await expect(page.locator('.preview-label')).toContainText('Road');
    await canvas.dispatchEvent('pointercancel', { pointerId: 1, isPrimary: true });
    await page.mouse.up();
    expect((await read(page)).cells[30].kind).toBeUndefined();
    await canvas.evaluate((el) => {
      el.addEventListener(
        'pointerup',
        () => {
          const start = performance.now();
          requestAnimationFrame(() =>
            Object.assign(window, { releaseFrame: performance.now() - start }),
          );
        },
        { capture: true, once: true },
      );
    });
    await page.mouse.click(q.x, q.y);
    await page.waitForFunction(() =>
      Number.isFinite((window as unknown as { releaseFrame: number }).releaseFrame),
    );
    const releaseFrame = await page.evaluate(
      () => (window as unknown as { releaseFrame: number }).releaseFrame,
    );
    await mkdir('evidence', { recursive: true });
    await writeFile(
      `evidence/${info.project.name}-${renderer}-response.json`,
      JSON.stringify({ pointerReleaseToNextFrameMs: releaseFrame }),
    );

    const built = act(before, { type: 'build', index: 30, kind: 'road' });
    expect(await read(page)).toEqual(built);
    await page.getByTestId('advance').evaluate((b: HTMLButtonElement) => {
      b.click();
      b.click();
    });
    const result = act(built, { type: 'advance' });
    expect(await read(page)).toEqual(JSON.parse(JSON.stringify(result)));
    await context.setOffline(true);
    await page.reload();
    await page.getByTestId('continue').click();
    expect(await read(page)).toEqual(JSON.parse(JSON.stringify(result)));
    expect(stats(await read(page))).toEqual(stats(result));
    await expect(canvas).toHaveAttribute('data-renderer', renderer);
    await page.screenshot({ path: `evidence/${info.project.name}-offline-${renderer}.png` });

    await page.getByTestId('pause').click();
    const alternate = { ...result, mode: before.mode === 'daily' ? 'campaign' : 'daily' };
    const score = stats(result).score;
    await page.evaluate(
      ({ alternate, score }) => {
        const current = JSON.parse(localStorage.getItem('sunward-city')!);
        delete current.kernel;
        current.city = alternate;
        current.best[0] = score;
        current.daily[String(alternate.seed)] = score;
        localStorage.setItem('sunward-city', JSON.stringify(current));
      },
      { alternate, score },
    );
    await page.reload();
    await page.getByTestId('continue').click();
    await expect(canvas).toHaveAttribute('data-renderer', renderer);
    expect(await read(page)).toEqual(JSON.parse(JSON.stringify(alternate)));
    await page.getByTestId('advance').click();
    const savedScores = await page.evaluate(() => {
      const current = JSON.parse(localStorage.getItem('sunward-city')!);
      return [current.best[0], current.daily[String(current.city.seed)]];
    });
    expect(savedScores).toEqual([score, score]);
  });
}

test('complete published game scope plays offline under the arcade policy and decodes each shipped cue', async ({
  page,
  context,
}, info) => {
  test.setTimeout(150000);
  const root = await mkdtemp(join(tmpdir(), 'sunward-scope-')),
    directory = join(root, route),
    arcade = resolve('../../arcade');
  await mkdir(directory, { recursive: true });
  await cp('dist', directory, { recursive: true });
  const [worker, nav, updates] = await Promise.all(
    ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map((f) =>
      readFile(join(arcade, f), 'utf8'),
    ),
  );
  await finalizeGame(directory, { slug: '17-sunward-city' }, worker, nav, updates);
  const headers = await readFile('public/_headers', 'utf8'),
    policy = headers.match(/Content-Security-Policy: (.+)/)![1];
  const mime: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.glb': 'model/gltf-binary',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.ogg': 'audio/ogg',
    '.woff2': 'font/woff2',
  };
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname;
    if (!path.startsWith(route)) {
      res.writeHead(404).end();
      return;
    }
    const file = join(root, path === route ? route + 'index.html' : path);
    try {
      const bytes = await readFile(file);
      res
        .writeHead(200, {
          'Content-Type': mime[extname(file)] ?? 'text/plain',
          'Content-Security-Policy': policy,
          'X-Content-Type-Options': 'nosniff',
        })
        .end(bytes);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  try {
    await page.addInitScript(() => {
      Object.assign(window, { cspErrors: [] });
      document.addEventListener('securitypolicyviolation', (e) =>
        (window as unknown as { cspErrors: string[] }).cspErrors.push(e.blockedURI),
      );
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw Error('Missing fixture address');
    const url = `http://127.0.0.1:${address.port}${route}`;
    await page.goto(url);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const manifest = await page.evaluate(() => fetch('./manifest.webmanifest').then((r) => r.json()));
    expect(manifest.id).toBe(route);
    await page.getByTestId('new-game').click();
    const q = await point(page, 30);
    await page.mouse.click(q.x, q.y);
    expect((await read(page)).cells[30].kind).toBe('road');
    await context.setOffline(true);
    await page.reload();
    await page.getByTestId('continue').click();
    expect((await read(page)).cells[30].kind).toBe('road');
    const files = (await readdir('public/coast/audio')).filter((x) => x.endsWith('.ogg')).sort();
    const decoded = await page.evaluate(async (files) => {
      const c = new OfflineAudioContext(1, 1, 48000);
      const measured = [];
      for (const file of files) {
        const response = await fetch('./coast/audio/' + file);
        if (!response.ok) throw Error(file);
        const b = await c.decodeAudioData(await response.arrayBuffer());
        measured.push({ file, seconds: b.duration, channels: b.numberOfChannels });
      }
      return measured;
    }, files);
    expect(decoded.filter((x) => x.channels === 2 && x.seconds === 60)).toHaveLength(8);
    expect(decoded.filter((x) => x.channels === 1 && x.seconds > 0)).toHaveLength(40);
    expect(await page.evaluate(() => (window as unknown as { cspErrors: string[] }).cspErrors)).toEqual(
      [],
    );
    const filesInCache = await page.evaluate(async () => {
      const cache = await caches.open(
        (await caches.keys()).find((k) => k.startsWith('small-worlds-17-sunward-city-'))!,
      );
      return (await cache.keys()).map((x) => new URL(x.url).pathname);
    });
    expect(filesInCache.every((p) => p.startsWith(route))).toBe(true);
    expect(filesInCache).toContain(route + 'coast/models/stadium.glb');
    await writeFile(
      `evidence/${info.project.name}-scope-audio.json`,
      JSON.stringify({ count: filesInCache.length, decoded }, null, 2),
    );
    expect((await stat(join(directory, 'sw.js'))).size).toBeGreaterThan(0);
  } finally {
    server.closeAllConnections();
    server.close();
    await rm(root, { recursive: true, force: true });
  }
});

test('flood ledger reports the resolved evacuation and preserves the next action feedback', async ({
  page,
}) => {
  let city = fresh(5);
  for (const a of policyRoute(5)) {
    if (a.type === 'build' && ['fire', 'dam', 'shelter', 'police'].includes(a.kind!)) continue;
    const next = act(city, a);
    if (next.disaster) break;
    city = next;
  }
  expect(city.month).toBe(5);
  await page.goto('/');
  await page.evaluate((city) => {
    localStorage.setItem(
      'sunward-city',
      JSON.stringify({
        v: 3,
        city,
        audio: { music: false, sfx: false, reducedMotion: true },
        seen: true,
        cleared: Array(36).fill(false),
        best: Array(36).fill(0),
        recorded: false,
        months: 0,
        losses: 0,
        daily: {},
      }),
    );
  }, city);
  await page.reload();
  await page.getByTestId('continue').click();
  await page.getByTestId('advance').click();
  expect(await read(page)).toEqual(JSON.parse(JSON.stringify(act(city, { type: 'advance' }))));
  await expect(page.locator('.storm-report')).toContainText('2.3 evacuated');
  await page.locator('[data-kind="farm"]').click();
  await expect(page.locator('.dispatch-pill')).toContainText('Food production');
  await expect(page.locator('.storm-report')).toBeVisible();
});
