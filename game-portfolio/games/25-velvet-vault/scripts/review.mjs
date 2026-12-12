import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
const label = process.argv[2] ?? 'after';
const url = process.env.VELVET_REVIEW_URL ?? 'http://127.0.0.1:47225/';
const dir = 'screenshots/remaster';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio'],
});
const p = await browser.newPage({ hasTouch: true });
await p.clock.setFixedTime(new Date(1));
await p.goto(url);
await p.setViewportSize({ width: 390, height: 844 });
await p.screenshot({ path: `${dir}/${label}-cover.png` });
await p.locator('[data-action=start]').click();
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [440, 956],
  [1280, 720],
  [1440, 900],
]) {
  await p.setViewportSize({ width, height });
  await p.evaluate(async () => {
    await Promise.all(
      [...document.images].map((i) => i.decode().catch(() => {})),
    );
  });
  await p.screenshot({ path: `${dir}/${label}-${width}.png` });
}
await browser.close();
