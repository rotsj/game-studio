import { expect, test } from '@playwright/test';
import type { Garden } from '../src/rules';

test('light masks preserve targets, leaks and resources at the same combat tick', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120000);
  const runs: Garden[][] = [];
  for (const light of [1, 0]) {
    const context = await browser.newContext({ baseURL, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      await page.clock.install({ time: new Date('2026-03-01T10:00:00Z') });
      await page.clock.pauseAt(new Date('2026-03-01T10:00:02Z'));
      await page.goto('/?renderer=canvas&light=' + light);
      await page.getByTestId('new-game').click();
      await page.locator('#garden[data-ready=true]').waitFor();
      await page.locator('[data-lamp=amber]').focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('[data-action=upgrade]')).toBeFocused();
      await page.locator('[data-action=wave]').evaluate((button) => button.click());
      const read = (): Promise<Garden> =>
        page.evaluate(() => JSON.parse(localStorage.getItem('mothline-save')!).garden);
      const history = [await read()];
      // Pause commits the kernel checkpoint. Compare the very same 50 ms tick
      // in both runs, independent of RAF alignment and the autosave interval.
      let elapsed = 0;
      for (let target = 20; target <= 600; target += 20) {
        let g = history.at(-1)!;
        for (let retry = 0; retry < 3 && elapsed < target && g.status === 'wave'; retry++) {
          await page.clock.runFor((target - elapsed) * 50 + 16);
          await page.getByTestId('pause').evaluate((button) => button.click());
          g = await read();
          elapsed = Math.round(g.time / 0.05);
          await page.getByTestId('resume').evaluate((button) => button.click());
        }
        history.push(g);
        if (g.status !== 'wave') break;
        expect(elapsed).toBe(target);
      }
      expect(history.length).toBeGreaterThan(5);
      expect(history.at(-1)?.status).toBe('build');
      runs.push(history);
    } finally {
      await context.close();
    }
  }
  expect(runs[0]).toEqual(runs[1]);
});

test('cancel restores the prior selection, preview lamp and v3 resources', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.locator('#garden[data-ready=true]').waitFor();
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('mothline-save')!).garden);
  const old = await read();
  const card = page.locator('[data-lamp=prism]');
  const pad = page.locator('[data-slot="10"]');
  const box = await card.boundingBox(),
    dest = await pad.boundingBox();
  if (!box || !dest) throw new Error('Missing drag targets');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(dest.x + dest.width / 2, dest.y + dest.height / 2, { steps: 4 });
  await card.evaluate((button) =>
    button.dispatchEvent(
      new PointerEvent('pointercancel', { bubbles: true, pointerId: 1, isPrimary: true }),
    ),
  );
  await page.mouse.up();
  expect(await read()).toEqual(old);
  await expect(page.locator('.inspection')).toContainText('Plant an amber lamp');
  await expect(page.locator('[data-slot="5"]')).toHaveClass(/selected/);
});
