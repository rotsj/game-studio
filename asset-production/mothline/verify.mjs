// Exercise the assigned game under the real arcade finalizer and scoped CSP.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { finalizeGame } from '../../game-portfolio/tools/arcade-build.mjs';
const root = path.resolve(import.meta.dirname, '../../game-portfolio');
const game = path.join(root, 'games/07-mothline');
const require = createRequire(path.join(game, 'package.json'));
const { chromium, webkit } = require('playwright');
const output = path.join(game, 'evidence/remaster/final');
const scratch = path.join(game, '.cache');
await fs.mkdir(scratch, { recursive: true });
const site = await fs.mkdtemp(path.join(scratch, 'mothline-assembled-'));
const scope = path.join(site, 'games/mothline');
await fs.mkdir(output, { recursive: true });
await fs.mkdir(scope, { recursive: true });
await fs.cp(path.join(game, 'dist'), scope, { recursive: true });
const shared = async (file) => fs.readFile(path.join(root, 'arcade', file), 'utf8');
await finalizeGame(
  scope,
  { slug: '07-mothline' },
  await shared('game-service-worker.js'),
  await shared('game-navigation.js'),
  await shared('public/updates.js'),
);
const csp = (await fs.readFile(path.join(game, 'public/_headers'), 'utf8'))
  .split('Content-Security-Policy: ')[1]
  .split('\n')[0];
const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
};
let bytes = 0;
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  const file = path.resolve(site, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''));
  if (!file.startsWith(scope + '/')) return res.writeHead(404).end();
  try {
    const data = await fs.readFile(file);
    bytes += data.length;
    res
      .writeHead(200, {
        'Content-Type': mime[path.extname(file)] ?? 'text/plain',
        'Content-Security-Policy': csp,
        'Cache-Control': 'no-cache',
      })
      .end(data);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + server.address().port + '/games/mothline/';
const results = [];
const errors = [];
const snapshot = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('mothline-save')));
const check = (condition, why) => {
  if (!condition) throw Error(why);
};
async function capture(page, name) {
  await page.screenshot({ path: path.join(output, name + '.png'), animations: 'disabled' });
}
async function visual(browser) {
  const c = await browser.newContext({ reducedMotion: 'reduce' });
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  const dims = [
    [320, 568],
    [390, 844],
    [440, 956],
    [1280, 720],
    [1440, 900],
  ];
  for (const [w, h] of dims) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(url);
    await p.locator('.cover-art img').evaluate((i) => i.decode());
    await capture(p, 'menu-' + w);
    await p.getByTestId('new-game').click();
    await p.locator('#garden[data-ready=true]').waitFor();
    await p.locator('[data-lamp=amber]').click();
    await capture(p, 'build-' + w);
    check((await snapshot(p)).garden.lamps[0].slot === 5, 'Opening slot');
    await p.locator('[data-slot="6"]').click();
    await p.locator('[data-lamp=moon]').click();
    await p.locator('[data-slot="9"]').click();
    await p.locator('[data-lamp=prism]').click();
    await p.locator('[data-action=risk]').click();
    await p.locator('[data-action=wave]').click();
    await p.waitForTimeout(2100);
    await capture(p, 'flight-' + w);
  }
  await c.close();
}
async function audit(browser, engine) {
  const c = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.addInitScript(() => {
    window.mothCsp = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.mothCsp.push(e.violatedDirective),
    );
  });
  bytes = 0;
  await p.goto(url);
  await p.getByTestId('new-game').click();
  await p.locator('#garden[data-ready=true]').waitFor();
  await p.locator('[data-lamp=amber]').click();
  const firstAction = bytes;
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  const scopeInfo = await p.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const cache = await caches.open(
      (await caches.keys()).find((k) => k.startsWith('small-worlds-07-mothline-')),
    );
    const reqs = await cache.keys();
    return {
      scope: new URL(reg.scope).pathname,
      files: reqs.length,
      scoped: reqs.every((r) => new URL(r.url).pathname.startsWith('/games/mothline/')),
    };
  });
  const installTraffic = bytes;
  check(scopeInfo.scoped && scopeInfo.files > 100, 'Incomplete scoped cache');
  await p.getByTestId('pause').click();
  await c.setOffline(true);
  await p.reload();
  await p.getByTestId('continue').click();
  await p.getByTestId('resume').click();
  await p.locator('#garden[data-ready=true]').waitFor();
  check((await snapshot(p)).garden.lamps[0].slot === 5, 'Offline v3 continuation');
  const audio = await p.evaluate(async () => {
    const score = await fetch('./nocturne/score.json').then((r) => r.json());
    const ac = new AudioContext(),
      durations = {};
    for (const name of [
      ...score.events.flatMap((k) => [k + '-0', k + '-1']),
      ...score.routes.flatMap((k) => [k + '-idle', k + '-wave']),
    ]) {
      const r = await fetch('./nocturne/' + name + '.ogg');
      const decoded = await ac.decodeAudioData(await r.arrayBuffer());
      durations[name] = Number(decoded.duration.toFixed(3));
    }
    await ac.close();
    return durations;
  });
  check(Object.keys(audio).length === 50, 'Audio inventory');
  for (const [k, d] of Object.entries(audio))
    check(d > 0 && (!/-(idle|wave)$/.test(k) || Math.abs(d - 90) < 0.05), 'Audio duration ' + k);
  // A legacy v3 profile without a kernel checkpoint, with only its campaign progress.
  await p.addInitScript(() => {
    if (sessionStorage.getItem('opened-profile')) return;
    sessionStorage.setItem('opened-profile', '1');
    const s = JSON.parse(localStorage.getItem('mothline-save'));
    s.unlocked = 19;
    s.garden = null;
    delete s.checkpoint;
    s.settings = { music: false, sfx: false, reducedMotion: true };
    localStorage.setItem('mothline-save', JSON.stringify(s));
  });
  for (let i = 0; i < 20; i++) {
    await p.reload();
    await p.locator('[data-garden="' + i + '"]').click();
    await p.getByTestId('new-game').click();
    await p.locator('#garden[data-ready=true]').waitFor();
    check((await snapshot(p)).garden.garden === i, 'Offline garden ' + i);
  }
  const violations = await p.evaluate(() => window.mothCsp);
  results.push({
    engine,
    firstActionBytes: firstAction,
    throughInstallationBytes: installTraffic,
    ...scopeInfo,
    audio,
    gardens: 20,
    violations,
  });
  check(violations.length === 0, 'CSP');
  await c.close();
}
async function late(browser, tier) {
  const c = await browser.newContext({
    viewport: { width: 440, height: 956 },
    reducedMotion: 'reduce',
  });
  const p = await c.newPage();
  await p.clock.install({ time: new Date('2026-03-01T10:00:00Z') });
  await p.clock.pauseAt(new Date('2026-03-01T10:00:02Z'));
  await p.goto(url + '?renderer=' + tier);
  await p.addInitScript(() => {
    const lamps = [1, 5, 6, 9, 10, 14].map((slot, i) => ({
      slot,
      kind: ['amber', 'moon', 'prism'][i % 3],
      level: 3,
      branch: ['wide', 'slow', 'burst'][i % 3],
    }));
    const kinds = ['scout', 'tank', 'fast', 'shade', 'armored'];
    const moths = Array.from({ length: 26 }, (_, id) => ({
      id,
      x: 0.65 + (id % 5) * 0.64,
      y: 4.85 - (id % 19) * 0.26,
      hp: 3 + (id % 5) * 2,
      kind: kinds[id % 5],
    }));
    const garden = {
      version: 3,
      garden: 19,
      energy: 8,
      wave: 5,
      health: 10,
      status: 'wave',
      lamps,
      moths,
      time: 8,
      kills: 15,
      bonus: 0,
      chain: 9,
      bestChain: 9,
      score: 340,
      risk: true,
    };
    localStorage.setItem(
      'mothline-save',
      JSON.stringify({
        version: 3,
        garden,
        unlocked: 19,
        medals: Array(20).fill(0),
        settings: { music: false, sfx: false, reducedMotion: true },
        tutorial: true,
      }),
    );
  });
  await p.reload();
  await p.getByTestId('continue').click();
  await p.locator('canvas[data-renderer="' + tier + '"][data-ready=true]').waitFor();
  // Stop on a simulation tick. The two backends can have different display
  // frame phases even with a paused Playwright clock.
  let state = (await snapshot(p)).garden;
  for (let i = 0; i < 16 && state.time < 8.15 - 1e-8; i++) {
    await p.getByTestId('resume').evaluate((button) => button.click());
    await p.clock.runFor(66);
    await p.getByTestId('pause').evaluate((button) => button.click());
    state = (await snapshot(p)).garden;
  }
  check(Math.abs(state.time - 8.15) < 1e-8, 'Late snapshot registration');
  const checksum = createHash('sha256').update(JSON.stringify(state)).digest('hex');
  await p.getByTestId('resume').evaluate((button) => button.click());
  await capture(p, 'late-' + tier);
  await p.clock.resume();
  const pacing = await p.evaluate(async () => {
    let prev = performance.now();
    const dt = [];
    for (let i = 0; i < 100; i++) {
      const t = await new Promise(requestAnimationFrame);
      dt.push(t - prev);
      prev = t;
    }
    const s = dt.slice(1).sort((a, b) => a - b);
    return { median: s[49], p95: s[94], max: s.at(-1) };
  });
  results.push({
    renderer: tier,
    checksum,
    moths: state.moths.length,
    simulationTime: state.time,
    pacing,
  });
  await c.close();
}
async function clip(browser) {
  const c = await browser.newContext({
    viewport: { width: 390, height: 844 },
    recordVideo: { dir: output, size: { width: 390, height: 844 } },
  });
  const p = await c.newPage();
  const video = p.video();
  try {
    await p.goto(url);
    await p.getByTestId('new-game').click();
    await p.locator('#garden[data-ready=true]').waitFor();
    await p.locator('[data-lamp=amber]').click();
    await p.getByTestId('pause').click();
    await p.getByTestId('resume').click();
    await p.locator('[data-slot="6"]').click();
    await p.locator('[data-lamp=moon]').click();
    await p.locator('[data-slot="9"]').click();
    await p.locator('[data-lamp=prism]').click();
    await p.locator('[data-action=risk]').click();
    await p.locator('[data-action=wave]').click();
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('mothline-save')).garden.wave === 1,
      {},
      { timeout: 90000 },
    );
    await capture(p, 'wave-reward');
  } finally {
    await c.close();
  }
  await video.saveAs(path.join(output, 'garden-through-reward.webm'));
  await video.delete();
}
const chromiumOptions = {
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
};
try {
  const args = process.argv.slice(2);
  if (args.includes('clip')) {
    const b = await chromium.launch(chromiumOptions);
    try {
      await clip(b);
    } finally {
      await b.close();
    }
  }
  if (!args.length || args.includes('visual')) {
    const b = await chromium.launch(chromiumOptions);
    try {
      await visual(b);
    } finally {
      await b.close();
    }
  }
  if (!args.length || args.includes('late')) {
    const b = await chromium.launch(chromiumOptions);
    try {
      await late(b, 'canvas');
      await late(b, 'pixi');
      const [software, hardware] = results.filter((row) => row.renderer);
      check(software.checksum === hardware.checksum, 'Renderer divergence at the same tick');
    } finally {
      await b.close();
    }
  }
  for (const [name, type] of [
    ['chromium', chromium],
    ['webkit', webkit],
  ]) {
    if (args.length && !args.includes(name)) continue;
    const b = await type.launch(name === 'chromium' ? chromiumOptions : {});
    try {
      await audit(b, name);
    } finally {
      await b.close();
    }
  }
  check(!errors.length, errors.join('\n'));
} finally {
  await fs.writeFile(
    path.join(output, 'measurements-' + (process.argv.slice(2).join('-') || 'all') + '.json'),
    JSON.stringify({ results, errors }, null, 2),
  );
  await new Promise((resolve) => server.close(resolve));
  await fs.rm(site, { recursive: true, force: true });
}
