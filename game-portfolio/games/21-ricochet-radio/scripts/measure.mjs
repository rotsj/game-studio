import { chromium, webkit } from 'playwright';
import { writeFile, mkdir } from 'node:fs/promises';

const engine = process.argv[2] ?? 'chromium',
  origin = process.argv[3] ?? 'http://127.0.0.1:5351';
const browser = await (engine === 'webkit' ? webkit : chromium).launch(
  engine === 'webkit'
    ? { env: { ...process.env, GST_AUDIO_SINK: 'fakesink' } }
    : { args: ['--mute-audio'], executablePath: process.env.CHROMIUM_PATH },
);
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();
const constrained = process.argv[4] === 'mobile';
const output = { engine, version: browser.version() };
try {
  const start = Date.now();
  await page.goto(origin + '/games/ricochet-radio/', { waitUntil: 'domcontentloaded' });
  await page.getByTestId('new-game').waitFor();
  const menuReady = Date.now();
  await page.getByTestId('new-game').click();
  await page.getByRole('button', { name: 'Launch carrier' }).click();
  const launched = Date.now();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const installed = Date.now();
  const requests = await (await fetch(origin + '/__measure')).json();
  const transferred = (at) => requests.filter((r) => r.completed >= start && r.completed <= at);
  const bytes = (at) =>
    requests.reduce((sum, r) => {
      if (r.chunks?.length && r.started >= start)
        return sum + r.chunks.reduce((partial, [time, n]) => partial + (time <= at ? n : 0), 0);
      return sum + (r.completed >= start && r.completed <= at ? r.bytes : 0);
    }, 0);
  output.cold = {
    menuMs: menuReady - start,
    menuBytes: bytes(menuReady),
    launchMs: launched - start,
    launchBytes: bytes(launched),
    readyMs: installed - start,
    readyBytes: bytes(installed),
    duplicateRequests:
      transferred(installed).length - new Set(transferred(installed).map((r) => r.path)).size,
  };
  await page.getByTestId('pause').click();
  // Use the ordinary save entrypoint and a late-family v2 save for a reproducible density profile.
  await page.evaluate(() => {
    const s = window.__radio.state();
    Object.assign(s, {
      station: 41,
      unlocked: 41,
      physics: null,
      score: 0,
      mission: 0,
      relay: [],
      lives: 3,
      carrierHits: [],
      streak: 0,
      cleanChain: 0,
    });
    delete s.ended;
    s.settings = { ...s.settings, reducedMotion: false, sfx: false, music: false };
    localStorage.setItem('perf-fixture', JSON.stringify(s));
  });
  const seed = await page.evaluate(() => localStorage.getItem('perf-fixture'));
  await context.addInitScript((saved) => {
    localStorage.setItem('ricochet-radio-save', saved);
    localStorage.removeItem('ricochet-radio-kernel');
  }, seed);
  await context.setOffline(true);
  const warm = Date.now();
  await page.reload();
  await page.getByTestId('continue').click();
  const resumed = Date.now();
  output.offlineResumeMs = resumed - warm;
  output.cache = await page.evaluate(async () => {
    const k = (await caches.keys()).find((k) => k.includes('ricochet-radio')),
      cache = await caches.open(k),
      entries = await cache.keys();
    let bytes = 0;
    for (const entry of entries)
      bytes += (await (await cache.match(entry)).arrayBuffer()).byteLength;
    return { entries: entries.length, bytes };
  });
  if (!constrained)
    output.frames = await page.evaluate(async () => {
      const runs = [];
      for (let n = 0; n < 3; n++) {
        if (window.__radio.state().ended) {
          document.querySelector('[data-testid=restart]').click();
        }
        document.querySelector('[data-action=plunger]').click();
        let restarts = 0;
        const samples = await new Promise((resolve) => {
          const times = [];
          let last;
          function frame(time) {
            const restart = document.querySelector('[data-testid=restart]');
            if (restart) {
              restart.click();
              document.querySelector('[data-action=plunger]').click();
              restarts++;
              last = undefined;
              requestAnimationFrame(frame);
              return;
            }
            if (last !== undefined) times.push(time - last);
            last = time;
            if (times.length % 29 === 0)
              document
                .querySelector('[data-action="flip-' + (times.length % 2 ? 'right' : 'left') + '"]')
                .click();
            if (times.length % 53 === 0) document.querySelector('[data-action=plunger]').click();
            if (times.length < 120) requestAnimationFrame(frame);
            else resolve(times);
          }
          requestAnimationFrame(frame);
        });
        samples.sort((a, b) => a - b);
        const q = (p) => Number(samples[Math.ceil(p * samples.length) - 1].toFixed(2));
        runs.push({
          frames: samples.length,
          median: q(0.5),
          p95: q(0.95),
          p99: q(0.99),
          max: q(1),
          balls: window.__radio.state().physics.balls.length,
          restarts,
        });
      }
      return runs;
    });
  await mkdir('screenshots/phase-3', { recursive: true });
  await writeFile(
    'screenshots/phase-3/' + engine + (constrained ? '-mobile-link' : '-measurements') + '.json',
    JSON.stringify(output, null, 2) + '\n',
  );
  console.log(output);
} finally {
  await browser.close();
}
