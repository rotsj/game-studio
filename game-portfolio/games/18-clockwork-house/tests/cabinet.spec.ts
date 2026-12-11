import { expect, test } from '@playwright/test';
import { createServer } from 'node:http';
import { cp, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { finalizeGame } from '../../../tools/arcade-build.mjs';
import { newGame, act, visibleThreatTiles, type Room } from '../src/rules';
import rooms from '../src/rooms.json' with { type: 'json' };
import legacy from './fixtures/before-room-01.json' with { type: 'json' };

const key = 'clockwork-house-save';
const save = (page: import('@playwright/test').Page) =>
  page.evaluate((name) => JSON.parse(localStorage.getItem(name)!), key);
test('legacy checkpoint, both views, cancelled preview and repeated input', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.evaluate(
    ([key, legacy]) => localStorage.setItem(key, legacy),
    [key, JSON.stringify(legacy)],
  );
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(page.locator('#house-canvas')).toHaveAttribute(
    'data-ready',
    'true',
  );
  const right = page.locator('[data-input=right]');
  await right.dispatchEvent('pointerdown');
  await expect(page.locator('.preview-safe')).toHaveCount(1);
  await right.dispatchEvent('pointercancel');
  await expect(page.locator('.preview-safe')).toHaveCount(0);
  expect((await save(page)).run).toEqual(legacy.run);
  await page.getByTestId('undo').click();
  await right.click();
  const run = (await save(page)).run;
  expect(run.guards).toEqual(legacy.run.guards);
  expect(run.at).toBe(legacy.run.at);
  expect(run.turn).toBe(1);
  await page.locator('[data-action=view]').click();
  await expect(page.locator('#house-plan')).toBeVisible();
  for (const kind of ['right', 'wait'])
    await page.locator('[data-input=' + kind + ']').click();
  expect((await save(page)).run.turn).toBe(3);
  for (const label of ['up', 'right', 'down', 'left', 'wait']) {
    const box = await page.locator('[data-input=' + label + ']').boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(48);
    expect(box!.height).toBeGreaterThanOrEqual(48);
    expect(box!.y + box!.height).toBeLessThanOrEqual(568);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.locator('#house-canvas')).toBeVisible();
  await expect(page.locator('#house-plan')).toBeVisible();
});
test('keeper facing and sight remain identical after replaying a rewound beat', async ({
  page,
}) => {
  const initial = newGame(rooms[21] as Room);
  const state = {
    ...legacy,
    run: initial,
    kernelCheckpoint: undefined,
    settings: { music: false, sfx: false, reducedMotion: true },
  };
  await page.goto('/');
  await page.evaluate(
    ([name, value]) => localStorage.setItem(name, value),
    [key, JSON.stringify(state)],
  );
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(page.locator('#house-canvas')).toHaveAttribute(
    'data-ready',
    'true',
  );
  const next = structuredClone(initial);
  act(next, 'wait');
  for (let i = 0; i < 2; i++) {
    await page.locator('[data-input=wait]').click();
    const actual = (await save(page)).run;
    expect(actual.guards).toEqual(next.guards);
    for (const el of ['#house-canvas', '#house-plan']) {
      await expect(page.locator(el)).toHaveAttribute(
        'data-guards',
        next.guards.map((g) => g.at + '/' + g.facing).join(','),
      );
      await expect(page.locator(el)).toHaveAttribute('data-beat', '1');
    }
    expect(
      (
        await page
          .locator('.room-plan .sight')
          .evaluateAll((nodes) =>
            nodes.map((n) => Number((n as HTMLElement).dataset.cell)),
          )
      ).sort((a, b) => a - b),
    ).toEqual([...visibleThreatTiles(next)].sort((a, b) => a - b));
    await page.getByTestId('undo').click();
  }
});
test('strict-CSP arcade installation restores and plays offline with local media', async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const root = await mkdtemp(join(tmpdir(), 'clockwork-scope-'));
  const dir = join(root, 'games', 'clockwork-house');
  await cp('dist', dir, { recursive: true });
  const arcade = '../../arcade/';
  const [template, nav, updates] = await Promise.all(
    ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map(
      (file) => readFile(arcade + file, 'utf8'),
    ),
  );
  await finalizeGame(
    dir,
    { slug: '18-clockwork-house' },
    template,
    nav,
    updates,
  );
  const csp = (await readFile('public/_headers', 'utf8'))
    .split('Content-Security-Policy: ')[1]
    .split('\n')[0];
  const mime: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
    '.ogg': 'audio/ogg',
    '.glb': 'model/gltf-binary',
  };
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname;
    if (path === '/games/clockwork-house/index.html') {
      res.writeHead(302, { Location: '/games/clockwork-house/' }).end();
      return;
    }
    if (!path.startsWith('/games/clockwork-house/')) {
      res.writeHead(404).end();
      return;
    }
    const file = resolve(
      root,
      '.' + path + (path.endsWith('/') ? 'index.html' : ''),
    );
    try {
      const data = await readFile(file);
      res
        .writeHead(200, {
          'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
          'Content-Security-Policy': csp,
        })
        .end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  try {
    const { port } = server.address() as { port: number };
    const url = 'http://127.0.0.1:' + port + '/games/clockwork-house/';
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.addInitScript(() => {
      (window as any).violations = [];
      document.addEventListener('securitypolicyviolation', (e) =>
        (window as any).violations.push(e.violatedDirective),
      );
    });
    await page.goto(url);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await expect
      .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
      .toBe(true);
    await page.evaluate(
      ([key, value]) => localStorage.setItem(key, value),
      [
        key,
        JSON.stringify({
          ...legacy,
          settings: { music: false, sfx: false, reducedMotion: true },
        }),
      ],
    );
    await context.setOffline(true);
    await page.reload();
    await page.getByTestId('continue').click();
    await expect(page.locator('#house-canvas')).toHaveAttribute(
      'data-ready',
      'true',
    );
    await page.locator('[data-action=hint]').click();
    await expect(page.locator('.dispatch')).toContainText('Try ');
    await page.getByTestId('undo').click();
    await page.locator('[data-input=right]').click();
    expect((await save(page)).run.at).toBe(legacy.run.at);
    await page.getByTestId('pause').click();
    await page.locator('[data-action=home]').click();
    await page.locator('[data-action=daily]').click();
    expect((await save(page)).run.mode).toBe('daily');
    const sounds = await readdir('public/atelier/sound');
    const measured = await page.evaluate(async (ids) => {
      const ctx = new AudioContext(),
        durations: Record<string, number> = {};
      for (const id of ids) {
        const response = await fetch('./atelier/sound/' + id);
        const data = await ctx.decodeAudioData(await response.arrayBuffer());
        durations[id] = data.duration;
        if (data.numberOfChannels !== 1) throw Error(id);
      }
      await ctx.close();
      return durations;
    }, sounds);
    expect(Object.keys(measured)).toHaveLength(46);
    for (const [id, duration] of Object.entries(measured)) {
      if (id.startsWith('room-') || id.startsWith('waltz-'))
        expect(duration).toBeCloseTo(id.startsWith('room-') ? 60 : 50, 1);
      else {
        expect(duration).toBeGreaterThan(0.1);
        expect(duration).toBeLessThan(1.5);
      }
    }
    const scope = await page.evaluate(async () => {
      const reg = (await navigator.serviceWorker.getRegistration())!;
      const cache = await caches.open(
        (await caches.keys()).find((k) =>
          k.startsWith('small-worlds-18-clockwork-house-'),
        )!,
      );
      return {
        scope: reg.scope,
        paths: (await cache.keys()).map((req) => req.url),
        violations: (window as any).violations,
      };
    });
    expect(scope.scope).toBe(url);
    expect(scope.paths.every((path) => path.startsWith(url))).toBe(true);
    expect(scope.violations).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await context.setOffline(false);
    await new Promise<void>((ok) => server.close(() => ok()));
    await rm(root, { recursive: true, force: true });
  }
});

test.describe('cabinet attachment', () => {
  test.use({ serviceWorkers: 'block' });

  test('the floor plan accepts input while the kit loads and after context loss', async ({
    page,
  }) => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/atelier/cabinet.glb', async (route) => {
      await pending;
      await route.continue();
    });
    try {
      await page.goto('/');
      await page.getByTestId('new-game').click();
      await expect(page.locator('.warming #house-plan')).toBeVisible();
      await page.locator('[data-input=right]').click();
      expect((await save(page)).run.turn).toBe(1);
    } finally {
      release();
    }
    await expect(page.locator('#house-canvas')).toHaveAttribute(
      'data-ready',
      'true',
    );
    await expect(page.locator('.warming')).toHaveCount(0);
    await page
      .locator('#house-canvas')
      .dispatchEvent('webglcontextlost', { cancelable: true });
    await expect(page.locator('.fallback #house-plan')).toBeVisible();
    await page.getByTestId('undo').click();
    expect((await save(page)).run.turn).toBe(0);
  });
});
