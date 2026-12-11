import { chromium } from 'playwright';
import fs from 'node:fs/promises';
const output = 'evidence/remaster/final';
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio'],
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    recordVideo: { dir: '.cache', size: { width: 390, height: 844 } },
  });
  const p = await ctx.newPage();
  await p.goto(process.env.BRINE_URL ?? 'http://127.0.0.1:48222/');
  await p.getByTestId('new-game').click();
  const b = await p.getByTestId('first-move').boundingBox();
  await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await p.waitForFunction(() => window.__brine.state().run.catches.length > 0);
  await p.getByTestId('pause').click();
  await p.getByTestId('resume').click();
  await p.getByTestId('surface').click();
  await p.getByTestId('bank').waitFor({ timeout: 30000 });
  await p.screenshot({ path: output + '/landing.jpg' });
  await p.getByTestId('bank').click();
  await p.locator('.bank-receipt').waitFor();
  await p.screenshot({ path: output + '/banked.jpg' });
  const video = p.video();
  await ctx.close();
  await video.saveAs(output + '/first-voyage.webm');
} finally {
  await browser.close();
}
