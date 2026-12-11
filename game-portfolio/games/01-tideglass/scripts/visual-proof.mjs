// Capture the production entry, real moves and a restored late chart at the five review sizes.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import renderer from '../../../../asset-production/image.cjs';
import { makeChart, suggestedTurn, turn } from '../src/game.ts';

const url = process.argv[2] ?? 'http://127.0.0.1:4310/';
const folder = resolve(process.argv[3] ?? 'evidence/remaster/final');
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ args: ['--mute-audio'] });
try {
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
    const capture = async (name) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.images].filter((el) => el.clientWidth).map((el) => el.decode()),
        );
      });
      await page.screenshot({ path: resolve(folder, width + 'x' + height + '-' + name + '.png') });
    };
    await page.goto(url);
    await capture('coast');
    await page.getByTestId('new-game').tap();
    await capture('opening');
    const chart = makeChart(0);
    await page.locator('[data-tile="' + suggestedTurn(chart) + '"]').tap();
    await page.waitForTimeout(360);
    await capture('release');
    let late = makeChart(50);
    for (let n = 0; n < 2; n++) late = turn(late, suggestedTurn(late));
    await page.addInitScript((current) => {
      const key = 'tideglass-save',
        save = JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify({ ...save, current, unlocked: 50, touched: true }));
    }, late);
    await page.reload();
    await page.getByTestId('continue').tap();
    await capture('network');
    if (width === 320 && process.argv.includes('--voyage')) {
      // Proof at native CSS size, using four actual cells of the restored chart.
      const bounds = await page.getByTestId('game-board').boundingBox();
      const pitch = bounds.width / late.size;
      const crops = [];
      for (const index of [23, 32, 16, 1]) {
        const input = await page.screenshot({
          clip: {
            x: bounds.x + (index % late.size) * pitch,
            y: bounds.y + Math.floor(index / late.size) * pitch,
            width: pitch,
            height: pitch,
          },
        });
        crops.push({ input, top: 0, left: crops.length * pitch });
      }
      await renderer
        .sharp({ create: { width: pitch * 4, height: pitch, channels: 4, background: '#101d2a' } })
        .composite(crops)
        .png()
        .toFile(resolve(folder, 'valve-link-wet-elbow-unmet-harbour.png'));
    }
    if (width === 390) {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addStyleTag({ content: 'html { filter: grayscale(1); }' });
      await capture('network-monochrome-reduced');
    }
    await page.close();
  }
  if (process.argv.includes('--voyage')) {
    const viewport = { width: 390, height: 844 };
    const context = await browser.newContext({
      viewport,
      hasTouch: true,
      recordVideo: { dir: folder, size: viewport },
    });
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForTimeout(1200);
    await page.getByTestId('new-game').tap();
    await page.waitForTimeout(700);
    const tile = page.locator('[data-tile="11"]'),
      box = await tile.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(420);
    await page.screenshot({ path: resolve(folder, 'held.png') });
    await page.mouse.up();
    await page.waitForTimeout(450);
    await page.getByTestId('pause').tap();
    await page.screenshot({ path: resolve(folder, 'pause.png') });
    await page.waitForTimeout(1000);
    await page.getByTestId('resume').tap();
    await page.waitForTimeout(450);
    for (const i of [12, 13]) {
      await page.locator('[data-tile="' + i + '"]').tap();
      await page.waitForTimeout(500);
    }
    await page.getByRole('dialog').waitFor();
    await page.screenshot({ path: resolve(folder, 'medal.png') });
    await page.waitForTimeout(1300);
    await page.getByTestId('restart').tap();
    for (const i of [11, 11, 11, 12]) await page.locator('[data-tile="' + i + '"]').tap();
    await page.getByRole('dialog').waitFor();
    await page.screenshot({ path: resolve(folder, 'unresolved.png') });
    // Export only the named clip. Playwright's temporary recording goes under evidence.
    await page.waitForTimeout(1100);
    const video = page.video();
    await context.close();
    await video.saveAs(resolve(folder, 'first-voyage.webm'));
    await video.delete();
  }
} finally {
  await browser.close();
}
