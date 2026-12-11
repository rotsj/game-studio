import { chromium } from 'playwright';
import { rename, mkdir } from 'node:fs/promises';
import { HOLES, legalPlan } from '../../src/rules.ts';
import { openScope } from './scope.mjs';

const site = await openScope();
const browser = await chromium.launch({
  args: ['--mute-audio'],
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  await mkdir('.cache/film', { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    recordVideo: { dir: '.cache/film', size: { width: 390, height: 844 } },
  });
  const page = await context.newPage();
  await page.goto(site.url);
  await page.waitForTimeout(650);
  await page.locator('[data-a=new]').click();
  await page.waitForTimeout(250);
  const h = HOLES[0];
  const box = await page.getByTestId('course').boundingBox();
  const pos = (x, y) => [box.x + (x * box.width) / 320, box.y + (y * box.height) / 430];
  const quant = (angle, power, from) => {
    const [x, y] = pos(from?.x ?? h.tee, from?.y ?? h.teeY).map(Math.round);
    const d = 130 * power,
      dx = ((x - Math.round(x - (Math.sin(angle) * d * box.width) / 320)) * 320) / box.width,
      dy = ((Math.round(y + (Math.cos(angle) * d * box.height) / 430) - y) * 430) / box.height;
    return { angle: Math.atan2(dx, dy), power: Math.hypot(dx, dy) / 130 };
  };
  let paused = false;
  for (let i = 0; i < 6; i++) {
    const s = await page.evaluate(() => window.__switchbackSnapshot());
    if (s.ball?.holed) break;
    const step = legalPlan(h, ['draw', 'punch', 'bank'], false, 6, s.ball, s.clock, quant).shots[0];
    const [x, y] = pos(s.ball?.x ?? h.tee, s.ball?.y ?? h.teeY).map(Math.round);
    await page.locator('[data-tech=' + step.tech + ']').click();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(
      Math.round(x - (Math.sin(step.angle) * step.power * 130 * box.width) / 320),
      Math.round(y + (Math.cos(step.angle) * step.power * 130 * box.height) / 430),
      { steps: 4 },
    );
    await page.waitForTimeout(380);
    await page.mouse.up();
    if (!paused) {
      await page.locator('[data-a=pause]').click();
      await page.waitForTimeout(530);
      await page.locator('[data-a=resume]').click();
      paused = true;
    }
    await page.waitForFunction(() => {
      const b = window.__switchbackSnapshot().ball;
      return b?.resting || b?.holed || b?.wet;
    });
  }
  await page.getByRole('dialog', { name: 'Hole Complete' }).waitFor();
  await page.screenshot({ path: 'screenshots/phase-3/settlement.jpg', quality: 89 });
  await page.waitForTimeout(650);
  await page.locator('[data-a=bank]').click();
  await page.waitForTimeout(350);
  const video = page.video();
  await context.close();
  await rename(await video.path(), 'screenshots/phase-3/round.webm');
} finally {
  await browser.close();
  site.close();
}
