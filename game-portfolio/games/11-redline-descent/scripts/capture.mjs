import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { legalReplay, pilotAction, step } from '../src/game.ts';
const url = process.argv[2] || 'http://127.0.0.1:4320/';
const folder = 'evidence/remaster/' + (process.argv[3] || 'after');
await fs.mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio'],
});
const path = (n) => folder + '/' + n + '.png';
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
  await page.clock.install({ time: new Date('2026-12-03T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-03T12:00:01Z'));
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path('menu-' + width) });
  await page.getByTestId('new-game').tap();
  await page.clock.runFor(64);
  await page.waitForLoadState('networkidle');
  await page.clock.runFor(32);
  await page.screenshot({ path: path('flight-' + width) });
  if (width === 390 || width === 320 || width === 1280) {
    await page.locator('[data-action=right]').dispatchEvent('pointerdown', { pointerId: 15 });
    await page.locator('[data-action=shoot]').dispatchEvent('pointerdown', { pointerId: 16 });
    await page.clock.runFor(16);
    await page.screenshot({ path: path('burst-' + width) });
    await page.getByTestId('pause').tap();
    let run = legalReplay(1, 29);
    while (run.y < 323 && run.status === 'play') {
      const a = pilotAction(run);
      run = step(run, a.intent, a.fire);
    }
    await page.evaluate((r) => {
      const s = JSON.parse(localStorage.getItem('redline-descent-save'));
      s.run = r;
      delete s.kernel;
      localStorage.setItem('redline-descent-save', JSON.stringify(s));
    }, run);
    await page.reload();
    await page.getByTestId('continue').tap();
    await page.clock.runFor(16);
    await page.waitForLoadState('networkidle');
    await page.clock.runFor(16);
    await page.getByText('SECTOR 30/30').waitFor();
    await page.screenshot({ path: path('core-' + width) });
  }
  if (width === 390) {
    await page.getByTestId('pause').tap();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByTestId('resume').tap();
    await page.clock.runFor(32);
    await page.screenshot({ path: path('guardian-reduced') });
  }
  await page.close();
}
await browser.close();
