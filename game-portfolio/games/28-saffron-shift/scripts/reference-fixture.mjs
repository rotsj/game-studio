// Run against a development build of the original game to record one checkpoint and its next serve.
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
const browser = await chromium.launch({
  args: ['--mute-audio'],
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage();
  await page.goto(process.env.REFERENCE_URL || 'http://127.0.0.1:4829');
  await page.locator('[data-nav=map]').click();
  await page.locator('[data-shift="0"]').click();
  await page.locator('.cook-btn').first().click();
  while (!(await page.locator('.serve-btn').count())) await page.locator('[data-a=wait]').click();
  const storage = await page.evaluate(() =>
    Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('saffron-shift'))),
  );
  const station = await page.locator('.serve-btn').first().getAttribute('data-kitchen');
  await page.locator('.serve-btn').first().click();
  const after = await page.evaluate(() => window.__saffron.state().save);
  await writeFile(
    'tests/fixtures/original-service.json',
    JSON.stringify({ storage, station, after }, null, 2) + '\n',
  );
} finally {
  await browser.close();
}
