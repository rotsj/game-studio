import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { createServer } from 'vite';
import { assemble } from './scoped-server.mjs';
import assert from 'node:assert/strict';
const dest = 'evidence/remaster/final';
await fs.mkdir(dest, { recursive: true });
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
const { fallback, start, fishX, cargo, steer, step } = await vite.ssrLoadModule('/src/rules.ts');
const { decision } = await vite.ssrLoadModule('/tests/policy.ts');
await vite.close();
const saved = fallback();
saved.seen = true;
saved.unlocked = 4;
saved.settings = { music: false, sfx: false, reducedMotion: true };
saved.run = start(14, 4);
const r = saved.run;
let visible = [];
while (r.depth < 312) {
  steer(r, decision(r).target);
  step(r);
  visible = r.fish.filter((f) => !f.taken && Math.abs(f.depth - r.depth) <= 15 * r.gear.vision);
  if (
    r.depth > 115 &&
    visible.length >= 2 &&
    cargo(r) >= 3 &&
    visible.some((f) => Math.abs(fishX(r, f) - r.line) > r.gear.radius)
  )
    break;
}
assert.ok(visible.length >= 2);
const site = await assemble();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
});
const errors = [];
const receipts = [];
try {
  for (const mode of ['webgl', 'canvas']) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    const p = await context.newPage();
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.addInitScript((s) => {
      localStorage.setItem('brine-brass-save', JSON.stringify(s));
    }, saved);
    await p.clock.install({ time: new Date('2026-03-01T10:00:00') });
    await p.clock.pauseAt(new Date('2026-03-01T10:00:01'));
    await p.goto(site.url + '?renderer=' + mode);
    await p.getByTestId('continue').click();
    await p.locator('.sea-plates[data-renderer="' + mode + '"]').waitFor({ timeout: 20000 });
    await p.evaluate(async (region) => {
      await Promise.all(
        ['swim-' + region, ...[0, 1, 2].map((n) => 'sea-' + region + '-' + n), 'water', 'lamp'].map(
          async (name) => {
            const im = new Image();
            im.src = './plates/' + name + '.webp';
            await im.decode();
          },
        ),
      );
    }, r.region);
    await p.clock.runFor(32);
    const ids = await p.locator('.sea-plates').getAttribute('data-visible');
    assert.equal(ids, visible.map((f) => f.id).join(','));
    const snapshot = await p.evaluate(() => window.__brine.state().run);
    assert.deepEqual(snapshot, r);
    await p.screenshot({ path: dest + '/silt-' + mode + '.png' });
    if (mode === 'webgl') {
      await p
        .locator('.sea-plates')
        .evaluate((el) => el.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      await p.locator('.sea-plates[data-renderer=canvas]').waitFor();
      await p.clock.runFor(16);
      assert.equal(await p.locator('.sea-plates').getAttribute('data-visible'), ids);
      await p.screenshot({ path: dest + '/silt-after-loss.png' });
    }
    receipts.push({
      mode,
      ids,
      depth: r.depth,
      tick: r.tick,
      cargo: cargo(r),
      radius: r.gear.radius,
      sonar: 15 * r.gear.vision,
    });
    await context.close();
  }
  const pacing = [];
  for (const mode of ['canvas', 'webgl']) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'no-preference',
    });
    await page.addInitScript((s) => localStorage.setItem('brine-brass-save', JSON.stringify(s)), {
      ...saved,
      settings: { ...saved.settings, reducedMotion: false },
    });
    await page.goto(site.url + '?renderer=' + mode);
    await page.getByTestId('continue').click();
    await page.locator('.sea-plates[data-renderer="' + mode + '"]').waitFor();
    await page.waitForTimeout(500);
    const gaps = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const intervals = [];
          let last;
          function frame(t) {
            if (last !== undefined) intervals.push(t - last);
            last = t;
            if (intervals.length === 120) resolve(intervals.sort((a, b) => a - b));
            else requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        }),
    );
    pacing.push({
      mode,
      frames: gaps.length,
      median: gaps[59],
      p95: gaps[113],
      p99: gaps[118],
      max: gaps[119],
    });
    await page.close();
  }
  await fs.writeFile(dest + '/silt-frame-intervals.json', JSON.stringify(pacing, null, 2));
  assert.deepEqual(errors, []);
  await fs.writeFile(dest + '/renderer-parity.json', JSON.stringify(receipts, null, 2));
} finally {
  await browser.close();
  await site.close();
}
