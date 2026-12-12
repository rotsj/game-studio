import { chromium, webkit } from 'playwright';
import fs from 'node:fs/promises';
const url = process.env.BELL_URL || 'http://127.0.0.1:4616/';
const engine = process.env.BELL_ENGINE || 'chromium';
const browser =
  engine === 'webkit'
    ? await webkit.launch({ env: { ...process.env, GST_AUDIO_SINK: 'fakesink' } })
    : await chromium.launch({
        executablePath: process.env.CHROMIUM || undefined,
        args: ['--mute-audio'],
      });
const dir = process.env.BELL_EVIDENCE || '../../../docs/remaster/results/06-bellwether';
try {
  if (!process.argv.includes('--cadence-only')) {
    const film = await browser.newContext({
      viewport: { width: 390, height: 844 },
      recordVideo: { dir: 'evidence/film', size: { width: 390, height: 844 } },
    });
    const page = await film.newPage();
    await page.goto(url);
    await page.locator('[data-testid="new-game"]:enabled').waitFor();
    await page.screenshot({ path: 'evidence/menu-390.png' });
    await page.waitForTimeout(500);
    await page.getByTestId('new-game').click();
    await page.getByTestId('game-board').waitFor();
    await page.keyboard.press('a');
    await page.waitForTimeout(300);
    await page.getByTestId('pause').click();
    await page.waitForTimeout(500);
    await page.getByTestId('resume').click();
    await page.locator('#phase').filter({ hasText: 'Return the phrase' }).waitFor();
    for (let i = 0; i < 8; i++) {
      if (await page.getByRole('dialog').count()) break;
      await page.keyboard.press(i % 2 ? 's' : 'd');
      await page.waitForTimeout(110);
    }
    await page.getByRole('dialog').waitFor();
    await page.waitForTimeout(650);
    await film.close();
    await page.video().saveAs(dir + '/performance.webm');
  }
  const testPage = await browser.newPage({
    viewport: { width: 440, height: 956 },
    deviceScaleFactor: 2,
  });
  await testPage.addInitScript(() =>
    localStorage.setItem(
      'bellwether-save',
      JSON.stringify({
        version: 4,
        unlocked: 29,
        best: Array(30).fill(0),
        medals: Array(30).fill(0),
        offset: 0,
        run: null,
        settings: { music: true, sfx: true, reducedMotion: false },
        tutorial: true,
        performances: 7,
      }),
    ),
  );
  if (!process.argv.includes('--cadence-only')) {
    const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await desktop.goto(url);
    await desktop.locator('[data-testid="new-game"]:enabled').waitFor();
    await desktop.screenshot({ path: 'evidence/menu-1440.png' });
    await desktop.close();
  }
  await testPage.goto(url);
  const idleP95Ms = await testPage.evaluate(async () => {
    const samples = [];
    let last = 0;
    await new Promise((resolve) => {
      function idle(t) {
        if (last) samples.push(t - last);
        last = t;
        if (samples.length < 120) requestAnimationFrame(idle);
        else resolve();
      }
      requestAnimationFrame(idle);
    });
    samples.sort((a, b) => a - b);
    return samples[Math.ceil(samples.length * 0.95) - 1];
  });
  await testPage.locator('[data-song="12"]').click();
  await testPage.locator('[data-action="practice"]').click();
  await testPage.getByTestId('new-game').click();
  await testPage.getByTestId('game-board').waitFor();
  await testPage.locator('#phase').filter({ hasText: 'Listen to the bells' }).waitFor();
  const metrics = await testPage.evaluate(async () => {
    const frames = [],
      input = [];
    const board = document.querySelector('canvas'),
      pads = [...document.querySelectorAll('[data-pad]')];
    let last = 0;
    await new Promise((resolve) => {
      function visit(time) {
        if (last) frames.push(time - last);
        if (frames.length > 0 && frames.length % 10 === 0 && frames.length < 220) {
          const pad = pads[(frames.length / 10) % 3];
          const stamp = performance.now();
          pad.dispatchEvent(
            new PointerEvent('pointerdown', {
              bubbles: true,
              pointerId: 100,
              pointerType: 'touch',
            }),
          );
          const handlerMs = performance.now() - stamp;
          const acknowledged = pad.classList.contains('pressed');
          requestAnimationFrame(() => {
            input.push({ ms: performance.now() - stamp, handlerMs, acknowledged });
            pad.dispatchEvent(
              new PointerEvent('pointerup', {
                bubbles: true,
                pointerId: 100,
                pointerType: 'touch',
              }),
            );
          });
        }
        last = time;
        if (frames.length < 240) requestAnimationFrame(visit);
        else resolve();
      }
      requestAnimationFrame(visit);
    });
    function q(a, p) {
      const s = [...a].sort((a, b) => a - b);
      return s[Math.ceil(s.length * p) - 1];
    }
    return {
      agent: navigator.userAgent,
      viewport: [innerWidth, innerHeight],
      dpr: devicePixelRatio,
      canvas: [board.width, board.height],
      frames: frames.length,
      frameMedianMs: q(frames, 0.5),
      frameP95Ms: q(frames, 0.95),
      inputs: input,
      inputP95Ms: q(
        input.map((x) => x.ms),
        0.95,
      ),
    };
  });
  await fs.writeFile(
    dir + '/' + engine + '-cadence.json',
    JSON.stringify({ idleP95Ms, ...metrics }, null, 2) + '\n',
  );
} finally {
  await browser.close();
}
