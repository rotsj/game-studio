import { chromium } from 'playwright';
import fs from 'node:fs/promises';
const [port, stage] = process.argv.slice(2);
const out = 'evidence/remaster/' + stage;
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
});
const context = await browser.newContext({ deviceScaleFactor: 1 });
const page = await context.newPage();
page.on('pageerror', (e) => console.error(e.message));
const sizes = [
  [320, 568],
  [390, 844],
  [440, 956],
  [1280, 720],
  [1440, 900],
];
await page.goto('http://127.0.0.1:' + port);
async function shoot(name) {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(180);
    await page.screenshot({ path: out + '/' + name + '-' + width + '.png' });
  }
}
await shoot('threshold');
await page.getByTestId('new-game').click();
await page.locator('[data-input=right]').click();
if (stage !== 'before')
  await page.locator('#house-canvas[data-ready=true]').waitFor();
await page.waitForTimeout(600);
await shoot('room');
if (stage === 'before')
  await fs.writeFile(
    'evidence/remaster/legacy-save.json',
    await page.evaluate(() => localStorage.getItem('clockwork-house-save')),
  );
await browser.close();
