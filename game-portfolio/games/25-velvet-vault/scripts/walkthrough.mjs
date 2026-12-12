import { chromium } from 'playwright';
import { mkdir, rename } from 'node:fs/promises';

const dir = 'screenshots/remaster';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio'],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  recordVideo: { dir, size: { width: 390, height: 844 } },
});
const page = await context.newPage();
await page.clock.setFixedTime(new Date(1));
await page.goto(process.env.VELVET_REVIEW_URL ?? 'http://127.0.0.1:47225/');
const tap = async (selector) => {
  await page.locator(selector).tap();
  await page.waitForTimeout(400);
};
await tap('[data-action=start]');
await tap('[data-lock="0"]');
await tap('[data-contract="9"]');
const cash = page.locator('[data-action=cash]');
await cash.dispatchEvent('pointerdown');
await page.waitForTimeout(450);
await cash.dispatchEvent('pointercancel');
await tap('[data-action=pause]');
await tap('[data-action=resume]');
await tap('[data-contract="0"]');
await tap('[data-action=cash]');
await page.screenshot({ path: dir + '/secured.png' });
await page.waitForTimeout(550);
const video = page.video();
await context.close();
await rename(await video.path(), dir + '/walkthrough.webm');
await browser.close();
