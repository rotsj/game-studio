import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
const stage = process.argv[2] ?? 'final';
const dest = `evidence/remaster/${stage}`;
await mkdir(dest, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
});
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
      reducedMotion: 'reduce',
    });
    await page.goto(process.env.BRINE_URL ?? 'http://127.0.0.1:48222/');
    await page.getByTestId('new-game').waitFor();
    await page.screenshot({ path: `${dest}/dock-${width}.jpg`, quality: 87 });
    await page.getByTestId('new-game').click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${dest}/dive-${width}.jpg`, quality: 89 });
    if (stage === 'final') {
      await page.clock.install({ time: new Date('2026-03-01T10:00:00') });
      await page.clock.pauseAt(new Date('2026-03-01T10:00:02'));
      const guide = await page.getByTestId('first-move').boundingBox();
      await page.mouse.click(guide.x + guide.width / 2, guide.y + guide.height / 2);
      await page.clock.runFor(1900);
      await page.screenshot({ path: dest + '/working-' + width + '.jpg', quality: 87 });
    }
    await page.close();
  }
} finally {
  await browser.close();
}
