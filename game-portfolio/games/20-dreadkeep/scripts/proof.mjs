import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const target = process.argv[2];
const base = process.env.DREADKEEP_URL ?? 'http://127.0.0.1:19200/';
mkdirSync(target, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--mute-audio', '--no-sandbox', '--enable-unsafe-swiftshader'],
});
const scenes = [];
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [440, 956],
  [1280, 720],
  [1440, 900],
]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.goto(base);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${target}/menu-${width}.jpg`, quality: 83 });
  await page.getByTestId('new-game').click();
  await page.waitForSelector('canvas[data-ready]');
  for (const [id, x] of [
    ['teeth', 1],
    ['scythe', 2],
    ['acid', 3],
  ]) {
    await page.locator(`[data-tool="${id}"]`).click();
    await page.locator(`[data-floor="0"][data-x="${x}"]`).click();
  }
  await page.getByTestId('release').click();
  await page.locator('[data-action="speed"]').click();
  await page.locator('[data-action="speed"]').click();
  await page.waitForFunction(() => window.__dreadkeep.state().spawn >= 4);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${target}/wave-${width}.jpg`, quality: 86 });
  scenes.push({
    width,
    height,
    ...(await page.evaluate(() => {
      const g = window.__dreadkeep.state();
      return {
        renderer: document.querySelector('canvas').dataset.backend,
        stage: g.stage.id,
        party: g.wave,
        arrived: g.spawn,
        defeated: g.stats.kills,
        fixtures: g.fixtures.map((f) => f.id),
      };
    })),
  });
  await page.close();
}
await browser.close();
writeFileSync(`${target}/scenes.json`, JSON.stringify(scenes, null, 2) + '\n');
