import { chromium } from 'playwright';
const tag = process.argv[2] || 'after';
const url = process.env.BELL_URL || 'http://127.0.0.1:4616/';
const out = '../../../docs/remaster/results/06-bellwether';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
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
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.goto(url);
    await page.locator('[data-testid="new-game"]:enabled').waitFor();
    await page.evaluate(() => document.fonts.ready);
    if (width === 390 || width === 1440)
      await page.screenshot({ path: out + '/' + tag + '-menu-' + width + '.png' });
    await page.addInitScript(() =>
      localStorage.setItem(
        'bellwether-save',
        JSON.stringify({
          version: 4,
          unlocked: 29,
          medals: Array(30).fill(0),
          best: Array(30).fill(0),
          run: null,
          settings: { music: false, sfx: false, reducedMotion: false },
          offset: 0,
          tutorial: true,
          performances: 7,
        }),
      ),
    );
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await page.locator('[data-song="10"]').click();
    await page.getByTestId('new-game').click();
    await page.getByTestId('game-board').waitFor();
    await page.clock.runFor(7712);
    await page.screenshot({ path: out + '/' + tag + '-' + width + '.png' });
    await page.close();
  }
} finally {
  await browser.close();
}
