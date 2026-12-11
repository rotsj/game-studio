/** Capture the native CSS-pixel compositions and an uninterrupted, muted first weave. */
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { resolve, join } from 'node:path';

const [url, label = 'final'] = process.argv.slice(2);
if (!url || !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(url))
  throw Error('Supply the local preview URL.');
if (!/^[a-z0-9-]+$/.test(label))
  throw Error('Use a filename-safe review label.');
const dest = resolve('evidence/studio', label);
await fs.mkdir(dest, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--mute-audio'],
});
try {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [440, 956],
    [1280, 720],
    [1440, 900],
  ]) {
    const movie = width === 390 && label === 'final';
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: true,
      deviceScaleFactor: 1,
      ...(movie ? { recordVideo: { dir: dest, size: { width, height } } } : {}),
    });
    const page = await context.newPage();
    await page.goto(url);
    await page.getByTestId('new-game').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const shot = async (name) =>
      page.screenshot({ path: join(dest, name + '.png') });
    await shot('cover-' + width);
    await page.getByTestId('new-game').click();
    await page.getByTestId('game-board').waitFor();
    await shot('opening-' + width);
    await page.locator('[data-letter="A"]').click();
    if (width === 390) {
      await shot('placed');
      const saved = await page.evaluate(() =>
        localStorage.getItem('wordweft-save'),
      );
      await fs.writeFile(join(dest, 'checkpoint.json'), saved);
      if (movie) {
        await page.getByTestId('pause').click();
        await shot('pause');
        await page.getByTestId('resume').click();
        const w = JSON.parse(saved).weave;
        for (let i = 0; i < w.board.length; i++) {
          if (w.board[i]) continue;
          await page.locator('[data-cell="' + i + '"]').click();
          await page
            .locator('[data-letter="' + w.puzzle.answer[i] + '"]')
            .click();
        }
        await page.getByTestId('result').waitFor();
        await shot('won');
      }
    }
    const video = page.video();
    await context.close();
    if (video) {
      await video.saveAs(join(dest, 'first-weave.webm'));
      await video.delete();
    }
  }
  if (label === 'final') {
    const page = await browser.newPage({
      viewport: { width: 720, height: 280 },
    });
    await page.goto(url);
    await page.evaluate(async () => {
      await document.fonts.load('600 40px "Montagu Slab"');
      const proof = document.createElement('section');
      proof.style.cssText =
        'padding:14px 22px;background:#f4ead5;color:#24374a';
      for (const size of [24, 40]) {
        const row = document.createElement('p');
        row.style.cssText =
          'font:600 ' + size + 'px/1.5 "Montagu Slab";letter-spacing:.03em';
        row.textContent = 'ABCDEFGHIJKLM NOPQRSTUVWXYZ';
        const caption = document.createElement('p');
        caption.textContent = size + ' CSS px';
        proof.append(caption, row);
      }
      document.body.replaceChildren(proof);
    });
    await page.screenshot({ path: join(dest, 'alphabet.png') });
  }
} finally {
  await browser.close();
}
