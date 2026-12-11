import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
const url = process.env.SAFFRON_URL ?? 'http://127.0.0.1:4337/';
const out = process.env.SAFFRON_EVIDENCE ?? 'evidence/visual';
const label = process.argv[2] ?? 'after';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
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
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    await page.goto(url);
    await page.screenshot({ path: `${out}/${label}-menu-${width}.png` });
    await page.locator('[data-a=new]').click();
    await page.screenshot({ path: `${out}/${label}-opening-${width}.png` });
    await page.locator('.cook-btn').first().click();
    await page.screenshot({ path: `${out}/${label}-${width}.png` });
    await page.close();
  }
  if (label === 'after') {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      recordVideo: { dir: out, size: { width: 390, height: 844 } },
    });
    const page = await context.newPage();
    await page.goto(url);
    await page.locator('[data-a=new]').click();
    for (const st of ['oven', 'grill']) await page.locator('[data-kitchen=' + st + ']').click();
    await page.locator('[data-a=pause]').click();
    await page.locator('[data-a=resume]').click();
    await page.locator('[data-a=wait]').click();
    await page.locator('[data-pass=serve]').click();
    await page.locator('[data-a=graduate]').click();
    // Service every eligible plate, then start the next legal job in rail order.
    for (let i = 0; i < 65 && !(await page.locator('[data-a=claim]').count()); i++) {
      const serve = page.locator('[data-pass=serve]:enabled');
      if (await serve.count()) await serve.click();
      else {
        let started = false;
        for (const ticket of await page.locator('[data-order]').all()) {
          await ticket.click();
          const start = page.locator('.cook-btn');
          if (await start.count()) {
            await start.click();
            started = true;
            break;
          }
        }
        if (!started) await page.locator('[data-a=wait]').click();
      }
    }
    await page.locator('[data-a=claim]').waitFor();
    await page.screenshot({ path: out + '/settled.png' });
    const video = page.video();
    await context.close();
    await video.saveAs(out + '/service.webm');
  }
} finally {
  await browser.close();
}
