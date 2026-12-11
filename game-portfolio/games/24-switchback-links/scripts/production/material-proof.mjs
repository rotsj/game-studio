import { chromium } from 'playwright';
import { openScope } from './scope.mjs';
const site = await openScope();
const browser = await chromium.launch({
  args: ['--mute-audio'],
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(site.url);
  await page.locator('[data-a=new]').click();
  await page.addInitScript(() => {
    const save = JSON.parse(localStorage.getItem('switchback-links-save'));
    if (!save) return;
    save.holes = Array.from({ length: 48 }, (_, i) => i);
    save.reduced = true;
    save.audio = false;
    save.music = false;
    delete save.active;
    localStorage.setItem('switchback-links-save', JSON.stringify(save));
    localStorage.removeItem('switchback-links-kernel');
  });
  await page.reload();
  await page.addStyleTag({ content: 'body {filter:grayscale(1)}' });
  for (const id of [0, 8, 24, 32, 40, 16]) {
    await page.locator('[data-a=map]').click();
    await page.locator('[data-hole="' + id + '"]').click();
    await page.waitForTimeout(200);
    await page.getByTestId('course').screenshot({ path: '.cache/gray-' + id + '.png' });
    if (id === 16) {
      await page.addStyleTag({ content: 'body {filter:none}' });
      const b = await page.getByTestId('course').boundingBox();
      await page.mouse.move(b.x + (52 * b.width) / 320, b.y + (374 * b.height) / 430);
      await page.mouse.down();
      await page.mouse.move(b.x + (52 * b.width) / 320, b.y + (425 * b.height) / 430);
      await page.mouse.up();
      await page.waitForFunction(() => window.__switchbackSnapshot().ball?.wet === true);
      await page.screenshot({ path: 'screenshots/phase-3/water-hazard.jpg', quality: 89 });
    } else await page.locator('[data-a=home]').click();
  }
} finally {
  await browser.close();
  site.close();
}
