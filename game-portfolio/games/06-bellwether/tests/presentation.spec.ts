import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, relative, resolve } from 'node:path';
import { finalizeGame } from '../../../tools/arcade-build.mjs';
import { createRun, beatDuration, songFor } from '../src/game';
import bank from '../src/bank.json' with { type: 'json' };

test('scoped instrument decodes, plays two independent pads, and restores offline', async ({
  page,
  context,
}, info) => {
  const temp = await fs.mkdtemp(join(tmpdir(), 'bellwether-scope-'));
  const scope = join(temp, 'games', 'bellwether');
  await fs.cp('dist', scope, { recursive: true });
  const template = await fs.readFile('../../arcade/game-service-worker.js', 'utf8');
  const nav = await fs.readFile('../../arcade/game-navigation.js', 'utf8');
  const updates = await fs.readFile('../../arcade/public/updates.js', 'utf8');
  await finalizeGame(scope, { slug: '06-bellwether' }, template, nav, updates);
  const csp = (await fs.readFile('public/_headers', 'utf8'))
    .split('Content-Security-Policy: ')[1]
    .split('\n')[0];
  const mime: Record<string, string> = {
    '.js': 'text/javascript',
    '.html': 'text/html',
    '.json': 'application/json',
    '.css': 'text/css',
    '.ogg': 'audio/ogg',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
  };
  const requests: string[] = [];
  let bytes = 0;
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url!, 'http://localhost').pathname;
    requests.push(pathname);
    const path = resolve(temp, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''));
    if (relative(temp, path).startsWith('..')) {
      res.writeHead(403).end();
      return;
    }
    try {
      const file = await fs.readFile(path);
      bytes += file.length;
      res
        .writeHead(200, {
          'Content-Type': mime[extname(path)] || 'application/octet-stream',
          'Content-Security-Policy': csp,
        })
        .end(file);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Test server unavailable');
  const url = `http://127.0.0.1:${address.port}/games/bellwether/`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      (window as any).blocked = [];
      document.addEventListener('securitypolicyviolation', (e) =>
        (window as any).blocked.push(e.blockedURI),
      );
    });
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.goto(url);
    await expect(page.getByTestId('new-game')).toBeEnabled();
    await page.getByTestId('new-game').click();
    await page.getByTestId('game-board').waitFor();
    const low = page.locator('[data-pad="0"]'),
      high = page.locator('[data-pad="2"]');
    await low.dispatchEvent('pointerdown', { pointerId: 45, pointerType: 'touch' });
    await high.dispatchEvent('pointerdown', { pointerId: 46, pointerType: 'touch' });
    await expect(low).toHaveAttribute('aria-pressed', 'true');
    await expect(high).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#grade')).toHaveText('Ready');
    await expect(page.locator('#score')).toHaveText('0');
    const firstInputTransfer = bytes;
    await low.dispatchEvent('pointercancel', { pointerId: 45, pointerType: 'touch' });
    await expect(low).toHaveAttribute('aria-pressed', 'false');
    await expect(high).toHaveAttribute('aria-pressed', 'true');
    await high.dispatchEvent('pointerup', { pointerId: 46, pointerType: 'touch' });
    await page.keyboard.down('s');
    await expect(page.locator('[data-pad="1"]')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.up('s');
    await expect(page.locator('[data-pad="1"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#app')).toHaveClass('reduced');
    await page.clock.runFor(250);
    await page.getByTestId('pause').click();
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('bellwether-save')!));
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const offlineReadyTransfer = bytes;
    await context.setOffline(true);
    await page.reload();
    await page.getByTestId('continue').click();
    await page.getByTestId('resume').click();
    await page.clock.runFor(200);
    await page.getByTestId('pause').click();
    const resumed = await page.evaluate(() => JSON.parse(localStorage.getItem('bellwether-save')!));
    expect(resumed.run.time).toBeGreaterThan(save.run.time);
    expect(resumed.run.score).toBe(save.run.score);
    const decoded = await page.evaluate(async () => {
      const decoder = new OfflineAudioContext(1, 1, 48000);
      const measured: Record<string, { frames: number; channels: number; seam: number }> = {};
      for (const name of [
        'bells',
        'room-pulse',
        'room-offbeat',
        'room-chord',
        'room-hold',
        'room-call-response',
        'room-mutation',
      ]) {
        const response = await fetch('./instrument/' + name + '.ogg');
        const b = await decoder.decodeAudioData(await response.arrayBuffer());
        const channel = b.getChannelData(0);
        measured[name] = {
          frames: b.length,
          channels: b.numberOfChannels,
          seam: Math.abs(channel[0] - channel[channel.length - 1]),
        };
      }
      return measured;
    });
    for (const [name, rec] of Object.entries(decoded)) {
      expect(rec.channels).toBe(1);
      if (name === 'bells')
        expect(rec.frames).toBe(bank['mutation-entry'].first + bank['mutation-entry'].length + 480);
      else {
        expect(rec.frames).toBe(60 * 48000);
        expect(rec.seam).toBeLessThan(0.02);
      }
    }
    const files = await fs.readdir(scope, { recursive: true, withFileTypes: true });
    const assetCount = files.filter((e) => e.isFile()).length;
    expect(assetCount).toBeLessThanOrEqual(100);
    expect(
      requests.filter((p) => !p.startsWith('/games/bellwether/') && p !== '/favicon.ico'),
    ).toEqual([]);
    expect(await page.evaluate(() => (window as any).blocked)).toEqual([]);
    expect(errors).toEqual([]);
    await fs.mkdir('evidence', { recursive: true });
    await fs.writeFile(
      'evidence/' + info.project.name + '-scope.json',
      JSON.stringify({ firstInputTransfer, offlineReadyTransfer, assetCount, decoded }, null, 2),
    );
  } finally {
    await new Promise<void>((r) => {
      server.close(() => r());
      server.closeAllConnections();
    });
    await fs.rm(temp, { recursive: true, force: true });
  }
});

test('practice tolerates six mistakes and settles without unlocking a movement', async ({
  page,
}) => {
  const run = createRun(0, true);
  run.phase = 'answer';
  run.round = 2;
  run.mistakes = 6;
  run.time = (songFor(run).beats + 2) * beatDuration(run) - 0.35;
  await page.addInitScript(
    (run) =>
      localStorage.setItem(
        'bellwether-save',
        JSON.stringify({
          version: 4,
          run,
          unlocked: 0,
          best: Array(30).fill(0),
          medals: Array(30).fill(0),
          settings: { music: false, sfx: false, reducedMotion: true },
          offset: 0,
          tutorial: true,
          performances: 7,
        }),
      ),
    run,
  );
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
  await page.getByTestId('continue').click();
  await page.getByTestId('resume').click();
  await page.clock.runFor(600);
  await expect(page.getByRole('dialog')).toContainText('Practice complete');
  const profile = await page.evaluate(() => JSON.parse(localStorage.getItem('bellwether-save')!));
  expect(profile.run.phase).toBe('won');
  expect(profile.unlocked).toBe(0);
});

test('the restored calibration offset moves the same attack into its original judgment window', async ({
  page,
}) => {
  const run = createRun(0);
  run.phase = 'answer';
  run.time = beatDuration(run) - 0.24;
  await page.addInitScript(
    (run) =>
      localStorage.setItem(
        'bellwether-save',
        JSON.stringify({
          version: 4,
          run,
          unlocked: 0,
          best: Array(30).fill(0),
          medals: Array(30).fill(0),
          settings: { music: false, sfx: false, reducedMotion: true },
          offset: 0.1,
          tutorial: true,
          performances: 7,
        }),
      ),
    run,
  );
  await page.clock.install({ time: new Date('2026-02-01T10:00:00Z') });
  await page.clock.pauseAt(new Date('2026-02-01T10:01:00Z'));
  await page.goto('/');
  await page.getByTestId('continue').click();
  await page.getByTestId('resume').click();
  await page.keyboard.press('a');
  await expect(page.locator('#grade')).toHaveText('In time · early');
  await expect(page.locator('#score')).toHaveText('65');
});

test('calibration fills the card at compact width and keeps both signed endpoints', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.getByTestId('settings').click();
  const slider = page.getByRole('slider', { name: 'Timing adjustment' });
  const track = await slider.boundingBox();
  const card = await page.locator('.latency').boundingBox();
  expect(track!.width).toBeGreaterThan(card!.width * 0.75);
  await slider.focus();
  await page.keyboard.press('End');
  await expect(page.locator('output')).toHaveText('150 ms');
  await page.keyboard.press('Home');
  await expect(page.locator('output')).toHaveText('-150 ms');
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('bellwether-save')!).offset))
    .toBe(-0.15);
});

test('a recorded daily finale settles as a daily and preserves campaign records', async ({
  page,
}) => {
  const run = createRun(4, false, 20261203);
  run.phase = 'answer';
  run.round = 2;
  const song = songFor(run);
  run.judged = song.notes.map((_, i) => i);
  run.hits = run.perfect = run.combo = run.bestCombo = song.notes.length * 3;
  run.score = 100 * run.hits;
  run.time = (song.beats + 2) * beatDuration(run) - 0.1;
  await page.addInitScript(
    (run) =>
      localStorage.setItem(
        'bellwether-save',
        JSON.stringify({
          version: 4,
          run,
          unlocked: 0,
          best: Array(30).fill(0),
          medals: Array(30).fill(0),
          offset: 0,
          settings: { music: false, sfx: false, reducedMotion: true },
          tutorial: true,
          performances: 7,
        }),
      ),
    run,
  );
  await page.clock.install({ time: new Date('2026-02-01T10:00:00Z') });
  await page.clock.pauseAt(new Date('2026-02-01T10:01:00Z'));
  await page.goto('/');
  await page.getByTestId('continue').click();
  await page.getByTestId('resume').click();
  await page.clock.runFor(250);
  await expect(page.getByRole('dialog')).toContainText('Daily coda.');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bellwether-save')!));
  expect(saved.run.seed).toBe(run.seed);
  expect(saved.run.phase).toBe('won');
  expect(saved.medals).toEqual(Array(30).fill(0));
  expect(saved.unlocked).toBe(0);
});
