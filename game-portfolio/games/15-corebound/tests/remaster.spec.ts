import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { finalizeGame } from '../../../tools/arcade-build.mjs';
import { aim, createGame, launch, rebuild, step, type GameState } from '../src/game';

const state = () => (window as unknown as { __coreboundState: () => GameState }).__coreboundState();

test('scoped arcade installation decodes every sound and resumes a flight offline', async ({
  page,
  context,
}, info) => {
  test.setTimeout(150000);
  await mkdir('.cache', { recursive: true });
  const base = await mkdtemp(resolve('.cache/arcade-core-'));
  const root = join(base, 'games/corebound');
  const scope = '/games/corebound/';
  await cp('dist', root, { recursive: true });
  const arcade = resolve('../../arcade');
  await finalizeGame(
    root,
    { slug: '15-corebound' },
    ...(await Promise.all(
      ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map((name) =>
        readFile(join(arcade, name), 'utf8'),
      ),
    )),
  );
  const types: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.ogg': 'audio/ogg',
    '.woff2': 'font/woff2',
  };
  const headers = await readFile('public/_headers', 'utf8');
  const csp = headers
    .split('\n')
    .find((line) => line.includes('Content-Security-Policy:'))!
    .split('Policy: ')[1];
  const transfers: { path: string; bytes: number }[] = [];
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url!, 'http://localhost').pathname;
    if (pathname === '/site-build.json') {
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ version: 'test', games: [] }));
      return;
    }
    if (!pathname.startsWith(scope)) {
      res.writeHead(404).end();
      return;
    }
    const file = join(root, pathname.slice(scope.length) || 'index.html');
    try {
      const data = await readFile(file);
      res.setHeader('Content-Security-Policy', csp);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', types[extname(file)] ?? 'text/plain');
      transfers.push({ path: pathname, bytes: data.length });
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Missing local server');
  const url = 'http://127.0.0.1:' + address.port + scope;
  const audioFiles = (await readdir('public/sound')).filter((name) => name.endsWith('.ogg'));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const started = performance.now();
    await page.goto(url);
    // The assembler inserts its navigation beside the title on the next frame.
    // Wait for that real control before clicking a position on the finished menu.
    await expect(
      page.getByRole('link', { name: 'Back to the Small Worlds game library' }),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const daily = page.getByTestId('daily');
    await expect(daily).toBeVisible();
    const firstControlMs = Math.round(performance.now() - started);
    await daily.click();
    const board = page.getByTestId('game-board');
    await expect(board).toBeVisible();
    const firstActionMs = Math.round(performance.now() - started);
    const cold = transfers.reduce((sum, r) => sum + r.bytes, 0);
    const stage = await page.evaluate(state);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    const offlineReadyMs = Math.round(performance.now() - started);
    const seenPaths = new Set<string>();
    const repeatedBytes = transfers.reduce((sum, item) => {
      if (seenPaths.has(item.path)) return sum + item.bytes;
      seenPaths.add(item.path);
      return sum;
    }, 0);
    const installed = transfers.reduce((sum, r) => sum + r.bytes, 0);
    expect(await page.evaluate(() => navigator.serviceWorker.controller!.scriptURL)).toBe(
      url + 'sw.js',
    );
    expect(await page.locator('html').getAttribute('data-motion')).toBe('reduced');
    const box = (await board.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.925);
    await page.mouse.down();
    // Select the inward pixel on fractional CSS boundaries. Pointer events report
    // integer client coordinates in WebKit.
    await page.mouse.move(
      Math.ceil(box.x + box.width * 0.35),
      Math.ceil(box.y + box.height * 0.45),
    );
    await page.mouse.up();
    const shot = await page.evaluate(() => JSON.parse(localStorage.getItem('corebound-save-v1')!));
    expect(shot.game.shots).toBe(1);
    expect(Math.round((-shot.aim.angle * 180) / Math.PI)).toBe(101);
    expect(Math.round((shot.aim.power * 100) / 13)).toBe(81);
    await page.getByTestId('pause').click();
    const frozen = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('corebound-save-v1')!),
    );
    expect(frozen.game.status).toBe('flight');
    await context.setOffline(true);
    const warmStart = performance.now();
    await page.reload();
    await page.getByTestId('continue').click();
    const warmResumeMs = Math.round(performance.now() - warmStart);
    const model = rebuild(stage),
      preview = aim(model, 147, 315);
    expect(Math.abs(preview.angle - shot.aim.angle)).toBeLessThan(0.01);
    launch(model, shot.aim.angle, shot.aim.power);
    step(model, 200);
    await expect
      .poll(async () => (await page.evaluate(state)).status, { timeout: 15000 })
      .toBe(model.status);
    const ended = await page.evaluate(state);
    expect(ended.balls).toEqual(model.balls);
    expect(ended.blocks).toEqual(model.blocks);
    expect(ended.volley).toEqual(model.volley);
    const durations = await page.evaluate(async (names) => {
      const ctx = new OfflineAudioContext(1, 1, 48000);
      const output: Record<string, number> = {};
      for (const name of names) {
        const r = await fetch('./sound/' + name);
        if (!r.ok) throw Error('Missing ' + name);
        const data = await ctx.decodeAudioData(await r.arrayBuffer());
        if (data.numberOfChannels !== 1) throw Error('Expected mono ' + name);
        output[name] = data.duration;
      }
      return output;
    }, audioFiles);
    expect(Object.keys(durations)).toHaveLength(58);
    for (const [name, time] of Object.entries(durations)) {
      if (name.startsWith('score')) expect(time).toBeCloseTo(45, 1);
      else if (name.startsWith('cavern')) expect(time).toBeCloseTo(60, 1);
      else expect(time).toBeGreaterThan(0.1);
    }
    const cache = await page.evaluate(async () => {
      const keys = await caches.keys();
      const entry = await caches.open(
        keys.find((k) => k.startsWith('small-worlds-15-corebound-'))!,
      );
      const all = await entry.keys();
      let bytes = 0;
      for (const req of all) {
        const r = await entry.match(req);
        bytes += (await r!.arrayBuffer()).byteLength;
      }
      return {
        files: all.length,
        bytes,
        scopeOnly: all.every((req) => new URL(req.url).pathname.startsWith('/games/corebound/')),
      };
    });
    expect(cache.scopeOnly).toBe(true);
    expect(cache.files).toBeLessThanOrEqual(190);
    expect(cache.bytes).toBeLessThanOrEqual(19 * 1048576);
    expect(cold).toBeLessThan(11 * 1048576);
    await mkdir('evidence', { recursive: true });
    await writeFile(
      'evidence/' + info.project.name + '-delivery.json',
      JSON.stringify(
        {
          firstControlMs,
          firstActionMs,
          offlineReadyMs,
          warmResumeMs,
          repeatedBodyBytesToInstall: repeatedBytes,
          coldBodyBytes: cold,
          offlineReadyBodyBytes: installed,
          cache,
          decodedFiles: Object.keys(durations).length,
        },
        null,
        2,
      ),
    );
    expect(errors).toEqual([]);
  } finally {
    await context.setOffline(false);
    await page.goto('about:blank');
    await new Promise<void>((done) => server.close(() => done()));
    await rm(base, { recursive: true, force: true });
  }
});

test('high-density scatter volley stays inside the compact field and retains input parity', async ({
  page,
  context,
}, info) => {
  test.setTimeout(60000);
  const sizes = [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
  ];
  for (const size of sizes) {
    await page.setViewportSize(size);
    await page.goto('/');
    const game = createGame(19, 'campaign', 63);
    game.owned.push('scatter');
    game.tool = 'scatter';
    await page.evaluate(
      ({ game, reducedMotion }) =>
        localStorage.setItem(
          'corebound-save-v1',
          JSON.stringify({
            version: 1,
            game,
            screen: 'menu',
            seen: true,
            settings: { music: false, sfx: false, reducedMotion, contrast: reducedMotion },
          }),
        ),
      { game, reducedMotion: size.width === 320 },
    );
    await page.reload();
    await page.getByTestId('continue').click();
    const board = page.getByTestId('game-board');
    await board.focus();
    await page.keyboard.press('ArrowLeft');
    await page.getByTestId('overdrive').click();
    await board.focus();
    await page.keyboard.press('Space');
    await expect.poll(async () => (await page.evaluate(state)).balls.length).toBe(2);
    const snapshot = await page.evaluate(state);
    expect(snapshot.volley).toBe(game.volley - 2);
    expect(snapshot.shots).toBe(1);
    const toggle = page.getByTestId('overdrive');
    await expect(toggle).toBeDisabled();
    await expect(page.locator('[data-stat=core]')).toBeVisible();
    expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(56);
    await page.waitForFunction(() => window.__coreboundState().ticks >= 20);
    await page.screenshot({
      path: 'evidence/' + info.project.name + '-multiball-' + size.width + '.png',
    });
    await page.getByTestId('pause').click();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await page.getByTestId('continue').click();
    const resumed = await page.evaluate(state);
    expect(resumed.tool).toBe('scatter');
    expect(resumed.shots).toBe(1);
    await context.setOffline(false);
  }
});

test('profiles the busiest campaign shelf through a complete scatter volley', async ({
  browser,
}, info) => {
  const size = { width: 390, height: 844 };
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1 });
  try {
    const page = await ctx.newPage();
    await page.goto(String(info.project.use.baseURL));
    const game = createGame(101, 'campaign', 18);
    game.owned.push('scatter');
    game.tool = 'scatter';
    await page.evaluate(
      (game) =>
        localStorage.setItem(
          'corebound-save-v1',
          JSON.stringify({
            version: 1,
            game,
            screen: 'menu',
            seen: true,
            settings: { sfx: false, music: false, reducedMotion: false },
          }),
        ),
      game,
    );
    await page.reload();
    await page.getByTestId('continue').click();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      await document.fonts.ready;
    });
    await page.waitForFunction(() => {
      const wall = document.querySelector('.shaft-layer') as HTMLCanvasElement | null;
      return wall?.width === 420;
    });
    const board = page.getByTestId('game-board');
    const box = (await board.boundingBox())!;
    await page.screenshot({ path: 'evidence/' + info.project.name + '-densest.png' });
    const intervals = page.evaluate(
      () =>
        new Promise<number[]>((resolve) => {
          const samples: number[] = [];
          let prior = 0;
          function frame(t: number) {
            const g = (
              window as unknown as { __coreboundState: () => GameState }
            ).__coreboundState();
            if (g.status === 'flight') {
              if (prior) samples.push(t - prior);
              prior = t;
            } else if (prior) {
              resolve(samples);
              return;
            }
            requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        }),
    );
    await page.getByTestId('overdrive').click();
    await page.mouse.click(box.x + (320 / 420) * box.width, box.y + (215 / 700) * box.height);
    const samples = (await intervals).sort((a, b) => a - b);
    expect(samples.length).toBeGreaterThan(0);
    const quantile = (fraction: number) => samples[Math.floor((samples.length - 1) * fraction)];
    await mkdir('evidence', { recursive: true });
    await writeFile(
      'evidence/' + info.project.name + '-active-profile.json',
      JSON.stringify(
        {
          viewport: [size.width, size.height],
          dpr: 1,
          world: game.sector + 1,
          blocks: game.blocks.length,
          browser: browser.version(),
          samples: samples.length,
          median: quantile(0.5),
          p95: quantile(0.95),
          p99: quantile(0.99),
          longest: samples.at(-1),
        },
        null,
        2,
      ),
    );
  } finally {
    await ctx.close();
  }
});
