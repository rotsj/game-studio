import { chromium } from 'playwright';
const tag = process.argv[2] ?? 'after';
const url = process.env.LINKS_PROOF_URL ?? 'http://127.0.0.1:19224/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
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
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.goto(url);
    await page.locator('[data-a=new]').waitFor();
    await page
      .locator('.landscape')
      .first()
      .evaluate(async (el) => {
        if (el.decode) await el.decode();
      });
    await page.screenshot({ path: `screenshots/phase-3/${tag}-${width}-menu.jpg`, quality: 85 });
    await page.locator('[data-a=new]').click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `screenshots/phase-3/${tag}-${width}-play.jpg`, quality: 88 });
    await page.close();
  }
} finally {
  await browser.close();
}
