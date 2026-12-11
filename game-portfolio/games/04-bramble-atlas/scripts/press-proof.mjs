/** Run against an assembled, production-policy copy at the installed game route. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { finalizeGame } from '../../../tools/arcade-build.mjs';
import { bossIndex, createBrambleAtlasHost, intent, turnLimit } from '../src/rules.ts';
import { chooseAction } from '../tests/policy.ts';

const evidence = path.resolve(process.argv[2] || 'evidence/remaster');
await fs.mkdir(evidence, { recursive: true });
await fs.mkdir('.cache', { recursive: true });
const base = await fs.mkdtemp(path.resolve('.cache/assembled-')),
  route = '/games/bramble-atlas/';
const dir = path.resolve(base, '.' + route),
  arcade = path.resolve('../../arcade');
await fs.cp(process.argv[3] || 'dist', dir, { recursive: true });
await finalizeGame(
  dir,
  { slug: '04-bramble-atlas' },
  ...(await Promise.all(
    ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map((file) =>
      fs.readFile(path.join(arcade, file), 'utf8'),
    ),
  )),
);
const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
};
const headers = await fs.readFile('public/_headers', 'utf8');
const policy = headers.match(/Content-Security-Policy: (.+)/)[1];
let servedBytes = 0;
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname === '/site-build.json') {
    res.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
    return;
  }
  if (!url.pathname.startsWith(route)) {
    res.writeHead(404).end();
    return;
  }
  const target = path.resolve(
    base,
    '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''),
  );
  if (!target.startsWith(dir + path.sep)) {
    res.writeHead(403).end();
    return;
  }
  try {
    const content = await fs.readFile(target);
    servedBytes += content.byteLength;
    res
      .writeHead(200, {
        'Content-Type': mime[path.extname(target)] ?? 'text/plain',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': policy,
      })
      .end(content);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port + route;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--mute-audio'],
});
const errors = [];
async function settle(page) {
  await page.evaluate(() =>
    Promise.all([document.fonts.ready, ...Array.from(document.images, (i) => i.decode())]),
  );
}
function state() {
  return JSON.parse(localStorage.getItem('bramble-atlas-profile')).run;
}
try {
  const outputs = [];
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [440, 956],
    [1280, 720],
    [1440, 900],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: true,
      deviceScaleFactor: 1,
    });
    page.on('pageerror', (e) => errors.push(e.message));
    const startBytes = servedBytes;
    await page.addInitScript(() => {
      window.proofPolicyViolations = [];
      document.addEventListener('securitypolicyviolation', (e) => {
        window.proofPolicyViolations.push(e.violatedDirective);
      });
    });
    await page.goto(url);
    await page.getByTestId('new-game').waitFor();
    const launchBytes = servedBytes - startBytes;
    await settle(page);
    if (width === 390) await page.screenshot({ path: path.join(evidence, 'cover.png') });
    await page.getByTestId('new-game').tap();
    await settle(page);
    const before = await page.evaluate(state);
    if (width === 390) {
      const b = await page.locator('[data-card=fern]').first().boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      assert.deepEqual(await page.evaluate(state), before);
      await settle(page);
    }
    await page.waitForTimeout(140);
    await page.screenshot({ path: path.join(evidence, 'play-' + width + '.png') });
    const turn = await page.locator('.endturn').boundingBox();
    assert(turn.y + turn.height <= height + 1, 'End turn clipped at ' + width);
    if (width === 390) {
      await page.mouse.up();
      await page.getByTestId('pause').tap();
      await page.getByTestId('resume').tap();
      const saved = await page.evaluate(state);
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
      });
      await page.reload();
      await page.getByTestId('continue').tap();
      await page.context().setOffline(true);
      await page.reload();
      await page.getByTestId('continue').tap();
      await settle(page);
      assert.deepEqual(saved, await page.evaluate(state));
      await page.context().setOffline(false);
    }
    const assets = await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      const cache = await caches.open(
        (await caches.keys()).find((k) => k.startsWith('small-worlds-04-bramble-atlas-')),
      );
      const keys = await cache.keys();
      return keys.map((k) => k.url);
    });
    assert(assets.every((src) => src.startsWith(url)));
    outputs.push({
      width,
      height,
      endTurnBottom: Math.round(turn.y + turn.height),
      launchResponseBytes: launchBytes,
      cacheEntries: assets.length,
    });
    assert.deepEqual(await page.evaluate(() => window.proofPolicyViolations), []);
    await page.close();
  }
  // Choose a reachable late guardian, keeping the complete v5 snapshot produced by the engine.
  const host = createBrambleAtlasHost({ seed: 86013, style: 2 });
  let late = host.getState().entities;
  for (let i = 0; i < 600; i++) {
    const run = host.getState().entities;
    if (run.phase === 'battle' && run.encounter === 11 && run.hand.length >= late.hand.length)
      late = run;
    if (['won', 'lost'].includes(run.phase)) break;
    const a = chooseAction(run);
    host.dispatch(
      a.kind === 'play'
        ? { type: 'PLAY_CARD', payload: { id: a.id } }
        : a.kind === 'reward'
          ? { type: 'CHOOSE_REWARD', payload: { id: a.id } }
          : a.kind === 'route'
            ? { type: 'CHOOSE_ROUTE', payload: { choice: a.id } }
            : { type: 'END_TURN', payload: {} },
    );
  }
  assert.equal(late.encounter, 11);
  const p = await browser.newPage({ viewport: { width: 440, height: 956 }, hasTouch: true });
  await p.goto(url);
  await p.evaluate(
    (run) =>
      localStorage.setItem(
        'bramble-atlas-profile',
        JSON.stringify({
          version: 5,
          run,
          settings: { sfx: false, music: false, reducedMotion: false },
          wins: 0,
          volumes: 1,
          best: 11,
          bestScore: run.score,
        }),
      ),
    late,
  );
  await p.reload();
  await p.getByTestId('continue').tap();
  await settle(p);
  assert.deepEqual(await p.evaluate(state), late);
  await p.screenshot({ path: path.join(evidence, 'last-guardian.png') });
  const timings = await p.evaluate(async () => {
    const deltas = [];
    let last = await new Promise((resolve) => requestAnimationFrame(resolve));
    for (let i = 0; i < 120; i++) {
      const now = await new Promise((resolve) => requestAnimationFrame(resolve));
      deltas.push(now - last);
      last = now;
    }
    const decoded = Array.from(document.images)
      .filter((i) => i.complete)
      .map((i) => ({
        file: i.currentSrc.split('/').pop(),
        pixels: i.naturalWidth * i.naturalHeight,
      }));
    deltas.sort((a, b) => a - b);
    return { medianMs: deltas[59], p95Ms: deltas[113], decoded };
  });
  const visuals = JSON.parse(
    await fs.readFile('../../../asset-production/bramble-atlas/remaster/visuals.json', 'utf8'),
  );
  const unique = new Set(timings.decoded.map((i) => 'plates/' + i.file));
  const decodedSurfaceBytes = visuals
    .filter((i) => unique.has(i.file))
    .reduce((total, asset) => total + asset.width * asset.height * 4 * asset.frames, 0);
  const files = (await fs.readdir(dir, { recursive: true, withFileTypes: true })).filter((e) => e.isFile());
  const sizes = await Promise.all(files.map((file) => fs.stat(path.join(file.parentPath, file.name))));
  const result = {
    installedFiles: files.length,
    installedBytes: sizes.reduce((n, file) => n + file.size, 0),
    decodedSurfaceBytes,
    viewports: outputs,
    lateGuardian: {
      encounter: late.encounter + 1,
      boss: bossIndex(late),
      hand: late.hand.length,
      intent: intent(late),
      dusk: turnLimit(late) - late.turn + 1,
    },
    timings,
    errors,
  };
  assert.deepEqual(errors, []);
  await fs.writeFile(
    path.join(evidence, 'validation.json'),
    JSON.stringify(result, null, 2) + '\n',
  );
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
  await fs.rm(base, { recursive: true, force: true });
}
