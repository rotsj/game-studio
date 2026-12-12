import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { STAGES, solve, freshBoard, apply } from '../src/rules.ts';

// Run against a finalized preview. Pass an output folder to keep different print proofs.
const out = path.resolve(process.argv[2] ?? 'evidence/review');
const base = process.env.JUNCTION_REVIEW_URL ?? 'http://127.0.0.1:4336';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio'],
});
await mkdir(out, { recursive: true });
try {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [440, 956],
    [1280, 720],
    [1440, 900],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
    await page.goto(base);
    const shot = async (state) => {
      await page
        .locator('.plate')
        .first()
        .evaluate((el) => el.decode());
      await sharp(await page.screenshot())
        .webp({ quality: 88 })
        .toFile(path.join(out, 'after-' + width + '-' + state + '.webp'));
    };
    await shot('station');
    await page.locator('[data-a=new]').click();
    await page.locator('.actions [data-a=dispatch]').click();
    await page.waitForTimeout(150);
    await shot('map');
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const client = await page.context().newCDPSession(page);
  await client.send('Network.enable');
  await client.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 100,
    downloadThroughput: 1250000,
    uploadThroughput: 1250000,
  });
  const begin = Date.now();
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-a=new]').waitFor();
  const coverMs = Date.now() - begin;
  await page.locator('[data-a=new]').click();
  await page.locator('.station-target').waitFor();
  const usableMs = Date.now() - begin;
  const opening = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((r) => ({ path: new URL(r.name).pathname, bytes: r.encodedBodySize })),
  );
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.locator('[data-a=continue]').waitFor();
  const startWarm = Date.now();
  await page.locator('[data-a=continue]').click();
  await page.locator('.station-target').waitFor();
  const warmMs = Date.now() - startWarm;
  await client.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  const timetable = STAGES[47];
  let current = freshBoard(timetable),
    late = current;
  for (const a of solve(timetable)) {
    current = apply(timetable, current, a).board;
    if (current.node.startsWith('j') && !current.failure) late = current;
  }
  await page.addInitScript((board) => {
    const saved = JSON.parse(localStorage.getItem('junction-bloom-save'));
    if (saved?.active) {
      saved.active.stage = 47;
      saved.active.board = board;
      localStorage.setItem('junction-bloom-save', JSON.stringify(saved));
    }
  }, late);
  await page.reload();
  await page.locator('[data-a=continue]').click();
  await sharp(await page.screenshot())
    .webp({ quality: 90 })
    .toFile(path.join(out, 'last-light.webp'));
  await page.locator('[data-a=pause]').click();
  await sharp(await page.screenshot())
    .webp({ quality: 88 })
    .toFile(path.join(out, 'signal-pause.webp'));
  await page.locator('[data-a=resume]').click();
  await page.locator('.junction-switch').focus();
  const profile = await page.evaluate(async () => {
    const button = document.querySelector('.junction-switch');
    const settle = () => new Promise((resolve) => setTimeout(resolve, 150));
    const measure = (type) => {
      const start = performance.now();
      button.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', bubbles: true }));
      document.querySelector('.graph').getBoundingClientRect();
      return performance.now() - start;
    };
    const sample = async (held) => {
      const preview = [],
        throws = [];
      for (let i = 0; i < 64; i++) {
        await new Promise(requestAnimationFrame);
        preview.push(measure('keydown'));
        if (held) await settle();
        throws.push(measure('keyup'));
        if (held) await settle();
      }
      const percentile = (array, p) => array.sort((a, b) => a - b)[Math.ceil(array.length * p) - 1];
      return {
        samples: 64,
        holdMs: held ? 150 : 0,
        previewP95Ms: percentile(preview, 0.95),
        throwP95Ms: percentile(throws, 0.95),
      };
    };
    return {
      service: 48,
      occupied: JSON.parse(localStorage.getItem('junction-bloom-save')).active.board.node,
      burst: await sample(false),
      held: await sample(true),
    };
  });
  await writeFile(
    path.join(out, 'measurement.json'),
    JSON.stringify({ coverMs, usableMs, warmContinueMs: warmMs, opening, profile }, null, 2) + '\n',
  );
} finally {
  await browser.close();
}
