import { chromium } from 'playwright';
import fs from 'node:fs';
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--mute-audio'],
  });
  const dir = process.argv[2] ?? 'evidence/proof';
  fs.mkdirSync(dir, { recursive: true });
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [440, 956],
    [1280, 720],
    [1440, 900],
  ]) {
    const page = await browser.newPage({
      viewport: { width: w, height: h },
      deviceScaleFactor: 1,
    });
    page.on('pageerror', console.error);
    await page.goto(process.argv[3] ?? 'http://127.0.0.1:4322/');
    await page.evaluate(() => document.fonts.ready);
    if (w === 390 || w === 1280)
      await page.screenshot({ path: dir + '/menu-' + w + '.jpg' });
    await page.getByTestId('seed').fill('44');
    await page.getByTestId('new-game').click();
    await page.waitForTimeout(100);
    await page.screenshot({ path: dir + '/opening-' + w + '.jpg' });
    await page.locator('[data-draft]').first().click();
    await page.getByTestId('spin').click();
    await page.waitForTimeout(850);
    await page.screenshot({ path: dir + '/shift-' + w + '.jpg' });
    await page.close();
  }
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
