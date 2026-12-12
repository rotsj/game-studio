/** Sample a real 12-part shift against a running production preview. */
import { chromium, webkit } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const engine = process.argv[2] ?? 'chromium';
const url = process.argv[3] ?? 'http://127.0.0.1:4322/';
const browser = await (engine === 'webkit' ? webkit : chromium).launch(
  engine === 'webkit'
    ? {
        env: {
          ...process.env,
          WEBKIT_GST_AUDIO_SINK: 'fakesink',
          GST_AUDIO_SINK: 'fakesink',
        },
      }
    : { executablePath: process.env.CHROMIUM, args: ['--mute-audio'] },
);
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector('[data-testid=new-game]')) return;
      observer.disconnect();
      requestAnimationFrame(() => {
        window.menuReadyMs = performance.now();
      });
    });
    observer.observe(document, { subtree: true, childList: true });
  });
  await page.goto(url);
  await page.getByTestId('seed').fill('44');
  await page.getByTestId('new-game').click();
  for (let i = 0; i < 6; i++) {
    await page.locator('[data-draft]').first().click();
    const machines = page.locator('[data-machine]');
    if (await machines.count()) await machines.first().click();
    if (i === 5) break;
    await page.getByTestId('spin').click();
  }
  await page.locator('.station.working').waitFor({ state: 'detached' });
  await page.waitForTimeout(150);
  const metrics = await page.evaluate(async () => {
    const spin = document.querySelector('[data-testid=spin]');
    const settled = await new Promise((resolve) => {
      let last;
      const intervals = [];
      function measure(t) {
        if (last !== undefined) intervals.push(t - last);
        last = t;
        if (intervals.length === 60) resolve(intervals);
        else requestAnimationFrame(measure);
      }
      requestAnimationFrame(measure);
    });
    let clickAt, firstFrame;
    const intervals = await new Promise((resolve) => {
      const samples = [];
      let prior;
      requestAnimationFrame((t) => {
        prior = t;
        clickAt = performance.now();
        spin.click();
        function frame(next) {
          samples.push(next - prior);
          prior = next;
          firstFrame ??= performance.now() - clickAt;
          if (next - t >= 3800) resolve(samples);
          else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
    });
    const describe = (values) => {
      values.sort((a, b) => a - b);
      const q = (p) =>
        Math.round(values[Math.floor(values.length * p)] * 10) / 10;
      return {
        samples: values.length,
        median: q(0.5),
        p95: q(0.95),
        p99: q(0.99),
      };
    };
    return {
      agent: navigator.userAgent,
      menuReadyMs: window.menuReadyMs,
      nextFrameMs: firstFrame,
      settled: describe(settled),
      resolution: describe(intervals),
      parts: JSON.parse(localStorage.getItem('lucky-factory')).run.board.length,
    };
  });
  if (metrics.parts !== 12) throw Error('Profile did not reach a full draw');
  await mkdir('evidence', { recursive: true });
  await writeFile(
    'evidence/' + engine + '-workshop-profile.json',
    JSON.stringify(metrics, null, 2) + '\n',
  );
  console.log(metrics);
} finally {
  await browser.close();
}
