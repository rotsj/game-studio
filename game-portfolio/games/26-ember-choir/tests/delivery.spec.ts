import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { finalizeGame, gamePath } from '../../../tools/arcade-build.mjs';
import { fresh } from '../src/session';
import { makeRun } from '../src/sim/kernel';
import { choose } from './helpers/policy';
import { STAGES } from '../src/rules';

test('assembled window installs, decodes the score, and reopens dated paths and boss glass offline', async ({
  page,
  context,
}, info) => {
  test.setTimeout(120000);
  await fs.mkdir('evidence', { recursive: true });
  const root = await fs.mkdtemp(path.resolve('evidence', 'site-'));
  const game = { slug: '26-ember-choir' },
    scope = gamePath(game.slug),
    dest = path.join(root, scope);
  await fs.cp('dist', dest, { recursive: true });
  const src = '../../arcade/';
  const [worker, nav, updates, headers] = await Promise.all([
    fs.readFile(src + 'game-service-worker.js', 'utf8'),
    fs.readFile(src + 'game-navigation.js', 'utf8'),
    fs.readFile(src + 'public/updates.js', 'utf8'),
    fs.readFile('public/_headers', 'utf8'),
  ]);
  const csp = headers.match(/Content-Security-Policy: ([^\n]+)/)![1];
  const build = await finalizeGame(dest, game, worker, nav, updates);
  await fs.writeFile(
    path.join(root, 'site-build.json'),
    JSON.stringify({ games: [build], version: 'fixture' }),
  );
  const mime: Record<string, string> = {
    '.m4a': 'audio/mp4',
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.css': 'text/css',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.webmanifest': 'application/manifest+json',
  };
  let bytes = 0;
  const shaped = process.env.EMBER_SHAPED === '1';
  let nextChunk = 0;
  const delay = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  const requests: string[] = [];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, 'http://local'),
      relative = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
    try {
      const data = await fs.readFile(path.join(root, relative));
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
      const first = range ? Number(range[1]) : 0,
        last = range && range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1;
      const body = data.subarray(first, last + 1);
      res.setHeader('Content-Type', mime[path.extname(relative)] ?? 'application/octet-stream');
      res.setHeader('Content-Security-Policy', csp);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Accept-Ranges', 'bytes');
      if (range) {
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${first}-${last}/${data.length}`);
      }
      requests.push(url.pathname);
      if (shaped) {
        await delay(100);
        for (let i = 0; i < body.length && !res.destroyed; i += 16384) {
          const chunk = body.subarray(i, i + 16384);
          nextChunk = Math.max(nextChunk, performance.now()) + chunk.length / 1250;
          await delay(Math.max(0, nextChunk - performance.now()));
          if (!res.destroyed) {
            bytes += chunk.length;
            res.write(chunk);
          }
        }
        res.end();
      } else {
        bytes += body.length;
        res.end(body);
      }
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const url = 'http://127.0.0.1:' + (server.address() as { port: number }).port + scope;
  const start = Date.now(),
    errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) =>
      sessionStorage.setItem('blocked', e.blockedURI),
    );
    const seed = sessionStorage.getItem('pendingBoss');
    if (seed) {
      localStorage.setItem('ember-choir-save', seed);
      sessionStorage.removeItem('pendingBoss');
    }
  });
  try {
    await page.goto(url);
    await expect(page.locator('[data-a=new]')).toBeVisible();
    const menuBytes = bytes,
      menuMs = Date.now() - start;
    await page.clock.setFixedTime(new Date('2026-11-30T23:58Z'));
    await page.locator('[data-a=daily]').tap();
    const a = await page.evaluate(() => (window as any).__choir.state().save.active);
    const phrase = choose(STAGES[a.stage], a.cells, a.objectives, a.turns, a.loadout);
    await page.locator(`[data-cell="${phrase[0]}"]`).tap();
    const firstBytes = bytes,
      firstMs = Date.now() - start;
    await page.locator(`[data-cell="${phrase[1]}"]`).tap();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const throughInstall = bytes,
      installMs = Date.now() - start;
    const installed = await page.evaluate(async () => {
      const k = (await caches.keys()).find((k) => k.startsWith('small-worlds-26-ember-choir-'))!;
      return (await (await caches.open(k)).keys()).length;
    });
    await page.locator('[data-a=pause]').tap();
    await page.locator('[data-a=resume]').tap();
    await page.clock.setFixedTime(new Date('2026-12-01T00:10Z'));
    await context.setOffline(true);
    const warmStart = Date.now();
    await page.reload();
    await page.locator('[data-a=continue]').tap();
    expect(await page.evaluate(() => (window as any).__choir.state().save.active)).toMatchObject({
      day: '2026-11-30',
      path: phrase.slice(0, 2),
    });
    const warmMs = Date.now() - warmStart;
    const decode = await page.evaluate(async () => {
      const ctx = new AudioContext();
      const inventory: Record<string, number[]> = {};
      try {
        for (const id of [
          'seal',
          'armor',
          'rescue',
          'ember',
          'boss',
          'switch',
          'chapel',
          'utterances',
        ]) {
          const response = await fetch('./score/' + id + '.m4a');
          const buff = await ctx.decodeAudioData(await response.arrayBuffer());
          inventory[id] = [buff.numberOfChannels, buff.duration, buff.sampleRate];
        }
      } finally {
        await ctx.close();
      }
      return inventory;
    });
    expect(Object.keys(decode)).toHaveLength(8);
    const save = fresh();
    save.active = makeRun(save, 59, 'career', '2026-11-30');
    await page.evaluate((s) => sessionStorage.setItem('pendingBoss', JSON.stringify(s)), save);
    await page.reload();
    await page.locator('[data-a=continue]').tap();
    const boss = page.getByRole('button', { name: /wild boss, 5 layers/ });
    await expect(boss).toBeVisible();
    const samples = await page.evaluate(async () => {
      const frames: number[] = [];
      let prior = 0;
      return new Promise<number[]>((ok) => {
        const tick = (t: number) => {
          if (prior) frames.push(t - prior);
          prior = t;
          if (frames.length === 119) ok(frames);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    });
    const sorted = samples.toSorted((a, b) => a - b);
    await fs.writeFile(
      `evidence/${shaped ? 'shaped' : 'delivery'}-${info.project.name}.json`,
      JSON.stringify(
        {
          shaped,
          installMs,
          warmMs,
          menuBytes,
          menuMs,
          firstBytes,
          firstMs,
          throughInstall,
          installed,
          scope,
          p95Idle: sorted[Math.floor(sorted.length * 0.95)],
          decode,
          requests: [...new Set(requests)],
        },
        null,
        2,
      ),
    );
    expect(await page.evaluate(() => sessionStorage.getItem('blocked'))).toBeNull();
    expect(errors).toEqual([]);
    expect(requests.every((p) => p.startsWith(scope) || p === '/site-build.json')).toBe(true);
    expect(firstBytes).toBeLessThan(3 * 1048576);
  } finally {
    await context.setOffline(false);
    await new Promise<void>((ok) => server.close(() => ok()));
    await fs.rm(root, { recursive: true, force: true });
  }
});
