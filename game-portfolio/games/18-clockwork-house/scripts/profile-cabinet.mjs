import { chromium, webkit } from 'playwright';
import fs from 'node:fs/promises';
import { newGame, solve } from '../src/rules.ts';

const [port, engine = 'chromium'] = process.argv.slice(2);
const url = 'http://127.0.0.1:' + port;
const browser = await (engine === 'chromium' ? chromium : webkit).launch(
  engine === 'chromium'
    ? {
        executablePath: process.env.CHROMIUM_PATH,
        args: ['--mute-audio', '--enable-unsafe-swiftshader'],
      }
    : {},
);
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  hasTouch: true,
});
const page = await context.newPage();
const rooms = JSON.parse(await fs.readFile('src/rooms.json', 'utf8')),
  legacy = JSON.parse(
    await fs.readFile('tests/fixtures/before-room-01.json', 'utf8'),
  );
await page.goto(url);
const room = rooms[59],
  seed = newGame(room, 'workshop');
// Compute the route before sampling: the harness's search shares the host CPU.
const route = solve(seed, 220000, true);
const run = {
  ...legacy,
  run: seed,
  kernelCheckpoint: undefined,
  settings: { music: false, sfx: false, reducedMotion: false },
};
await page.evaluate(
  (json) => localStorage.setItem('clockwork-house-save', json),
  JSON.stringify(run),
);
await page.reload();
await page.getByTestId('continue').click();
await page.locator('#house-canvas[data-ready=true]').waitFor();
await page.waitForTimeout(500);
await page.evaluate(() => {
  const samples = (window.cabinetMeasurements = {
    intervals: [],
    responses: [],
    stop: false,
  });
  let prev = performance.now();
  function frame(t) {
    samples.intervals.push(t - prev);
    prev = t;
    if (!samples.stop) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  document.addEventListener(
    'click',
    (e) => {
      if (!e.target.closest('[data-input]')) return;
      const start = performance.now();
      requestAnimationFrame(() =>
        samples.responses.push(performance.now() - start),
      );
    },
    true,
  );
});
for (const act of route) await page.locator('[data-input="' + act + '"]').tap();
await page.getByTestId('result').waitFor();
const data = await page.evaluate(() => {
  const s = window.cabinetMeasurements;
  s.stop = true;
  const distribution = (arr) => {
    const n = arr.slice().sort((a, b) => a - b);
    return {
      samples: n.length,
      medianMs: n[Math.floor(n.length * 0.5)],
      p95Ms: n[Math.floor(n.length * 0.95)],
      p99Ms: n[Math.floor(n.length * 0.99)],
      longestMs: n.at(-1),
    };
  };
  return {
    engine: navigator.userAgent,
    dpr: devicePixelRatio,
    raf: distribution(s.intervals.slice(1)),
    clickToNextRaf: distribution(s.responses),
    note: 'Room 60 Workshop through a verified route. Software GPU on a shared Linux host. Response starts at delivery of the click.',
  };
});
await fs.mkdir('evidence/remaster/final', { recursive: true });
await fs.writeFile(
  'evidence/remaster/final/' + engine + '-room60.json',
  JSON.stringify(data, null, 2),
);
console.log(JSON.stringify(data));
await browser.close();
