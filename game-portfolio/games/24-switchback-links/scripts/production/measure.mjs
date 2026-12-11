import { chromium, webkit } from 'playwright';
import { writeFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { openScope } from './scope.mjs';
import assert from 'node:assert/strict';

const engine = process.argv[2] ?? 'chromium';
const browser = await (engine === 'chromium' ? chromium : webkit).launch(
  engine === 'chromium'
    ? { args: ['--mute-audio'], executablePath: process.env.CHROMIUM_PATH }
    : { env: { ...process.env, GST_AUDIO_SINK: 'fakesink' } },
);
const mobileLink = process.argv[3] === 'mobile';
const sample = Number(process.argv[4] ?? 1);
assert.ok(Number.isInteger(sample) && sample >= 1 && sample <= 3);
const site = await openScope(mobileLink);
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage(),
    violations = [];
  page.on('console', (m) => {
    if (/content security policy|refused to load/i.test(m.text())) violations.push(m.text());
  });
  const start = Date.now();
  await page.goto(site.url, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-a=new]').waitFor();
  const menu = Date.now();
  await page.locator('[data-a=new]').click();
  const usable = Date.now();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller != null);
  const ready = Date.now();
  const cache = await page.evaluate(async () => {
    const c = await caches.open((await caches.keys()).find((x) => x.startsWith('small-worlds-24'))),
      keys = await c.keys();
    let bytes = 0;
    for (const k of keys) bytes += (await (await c.match(k)).arrayBuffer()).byteLength;
    return { entries: keys.length, bytes };
  });
  const transfer = (end) =>
    site.transfers.filter((r) => r.at <= end).reduce((sum, r) => sum + r.bytes, 0);
  const report = {
    engine,
    version: browser.version(),
    sample,
    profile: mobileLink ? '10 Mb/s shared, 100 ms delay' : 'loopback',
    usableMenuMs: menu - start,
    usableMenuBytes: transfer(menu),
    firstActionMs: usable - start,
    firstActionBytes: transfer(usable),
    offlineReadyMs: ready - start,
    offlineReadyBytes: transfer(ready),
    cache,
  };
  await page.addInitScript(() => {
    if (location.protocol !== 'http:') return;
    const s = JSON.parse(localStorage.getItem('switchback-links-save'));
    delete s.active;
    s.holes = Array.from({ length: 48 }, (_, i) => i);
    s.alt = true;
    localStorage.setItem('switchback-links-save', JSON.stringify(s));
    localStorage.removeItem('switchback-links-kernel');
  });
  await page.goto('about:blank');
  await context.setOffline(true);
  const offline = Date.now();
  await page.goto(site.url);
  await page.locator('[data-a=map]').click();
  await page.locator('[data-hole="39"]').click();
  assert.match(await page.locator('.topbar-title').innerText(), /ALT TEE/);
  report.offlineLateMs = Date.now() - offline;
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
  const b = await page.getByTestId('course').boundingBox();
  const pos = (x, y) => [b.x + (x * b.width) / 320, b.y + (y * b.height) / 430];
  await page.mouse.move(...pos(226, 365));
  await page.mouse.down();
  await page.mouse.move(...pos(232, 400));
  async function intervals(count, rolling = false, target = page) {
    return await target.evaluate(
      async ({ count, rolling }) => {
        const arr = [];
        let last = performance.now();
        for (
          let i = 0;
          i < count && (!rolling || document.querySelector('[data-tech]').disabled);
          i++
        )
          await new Promise((ok) =>
            requestAnimationFrame((now) => {
              arr.push(now - last);
              last = now;
              ok();
            }),
          );
        arr.sort((a, b) => a - b);
        const p = (f) => +arr[Math.floor(arr.length * f)].toFixed(2);
        return { samples: arr.length, median: p(0.5), p95: p(0.95), p99: p(0.99), max: p(0.9999) };
      },
      { count, rolling },
    );
  }
  report.gatePreview = await intervals(75);
  await page.screenshot({
    path: 'screenshots/phase-3/' + engine + '-late-preview.jpg',
    quality: 89,
  });
  await page.mouse.up();
  assert.equal(await page.evaluate(() => window.__switchbackSnapshot().ball.strokes), 1);
  report.rolling = await intervals(60, true);
  if (!mobileLink) {
    const blank = await context.newPage();
    await blank.goto('about:blank');
    await blank.bringToFront();
    await blank.waitForTimeout(200);
    report.emptyPage = await intervals(75, false, blank);
    await blank.close();
  }
  const files = await readdir(site.out, { recursive: true });
  let fileCount = 0,
    totalBytes = 0;
  for (const f of files) {
    const s = await stat(join(site.out, f));
    if (s.isFile()) {
      fileCount++;
      totalBytes += s.size;
    }
  }
  Object.assign(report, { assembled: { fileCount, totalBytes }, violations });
  assert.deepEqual(violations, []);
  await writeFile(
    'screenshots/phase-3/' +
      engine +
      (mobileLink ? '-mobile-link' : '-measurements') +
      (sample > 1 ? '-' + sample : '') +
      '.json',
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(report);
} finally {
  await browser.close();
  site.close();
}
