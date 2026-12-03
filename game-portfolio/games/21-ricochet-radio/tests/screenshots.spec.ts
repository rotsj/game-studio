import { test, expect, type Page } from '@playwright/test';
import { Table, type Save } from '../src/rules';
import { plan } from './helpers/station-policy';

const state = (p: Page) =>
  p.evaluate(() => (window as unknown as { __radio: { state: () => Save } }).__radio.state());

async function aim(p: Page, dx: number, dy: number) {
  const box = (await p.locator('#table').boundingBox())!;
  const x = box.x + box.width * 0.5;
  const y = box.y + box.height * 0.82;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + (dx * box.width) / 360, y + (dy * box.height) / 570);
  await p.mouse.up();
}

test('capture 440x956 mobile overhaul screenshots (title, onboarding, gameplay, gameover)', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 440, height: 956 });
  await page.clock.install({ time: new Date('2026-12-03T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-03T12:00:00Z'));

  // 1. Title screen
  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  await page.screenshot({ path: 'screenshots/01-title.png' });

  // 2. Zero-text frame-1 onboarding
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await page.clock.runFor(250);
  await page.screenshot({ path: 'screenshots/02-onboarding.png' });

  // 3. Active gameplay with combo/relay hit
  let s = await state(page);
  for (let shot = 0; shot < 4 && s.score === 0; shot++) {
    const t = new Table(s);
    const cmd = plan(t);
    await aim(page, cmd.dx, cmd.dy);
    await page.clock.runFor(500);
    s = await state(page);
  }
  expect(s.score).toBeGreaterThan(0);
  await page.screenshot({ path: 'screenshots/03-gameplay.png' });

  // 4. Gameover screen (drain carriers to show near-miss & instant retry)
  for (let n = 0; n < 30 && !(await state(page)).ended; n++) {
    const cur = await state(page);
    if (cur.physics?.balls.some((b) => b.y > 420)) {
      await aim(page, 120, -100);
    }
    await page.clock.runFor(2000);
  }
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({ path: 'screenshots/04-gameover.png' });
});
