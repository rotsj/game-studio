import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 440, height: 956 }, hasTouch: true });

test('captures 01-title, 02-onboarding, 03-gameplay, and 04-gameover at 440x956', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  await page.screenshot({ path: 'screenshots/01-title.png' });

  // Enter Trial 1 directly (zero-text frame-1 onboarding)
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'screenshots/02-onboarding.png' });

  // Win Trial 1 (target: 2) to unlock Trial 2
  const canvasBox = (await page.locator('#c').boundingBox())!;
  const centerX = canvasBox.x + (210 * canvasBox.width) / 420;
  const dropY = canvasBox.y + 120;
  await page.touchscreen.tap(centerX, dropY);
  await page.waitForTimeout(2600);
  await page.touchscreen.tap(centerX, dropY);
  await page.waitForTimeout(2600);
  await expect(page.getByText('The cairn listens.')).toBeVisible();

  // Advance to Trial 2 (target: 3) and drop 2 stones to show active mid-game combo
  await page.getByTestId('restart').tap();
  await expect(page.locator('.topbar-trial')).toContainText('TRIAL 2');
  await page.touchscreen.tap(centerX, dropY);
  await page.waitForTimeout(2600);
  await page.touchscreen.tap(centerX, dropY);
  await page.waitForTimeout(2600);
  await expect(page.locator('#combo-readout')).toHaveClass(/hot/);
  await page.screenshot({ path: 'screenshots/03-gameplay.png' });

  // Return to Trial 1 and drop stones off-plinth to capture Game Over
  await page.getByTestId('pause').tap();
  await page.getByTestId('back').tap();
  await page.locator('[data-trial="1"]').tap();
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();

  for (let i = 0; i < 13; i++) await page.locator('[data-action="right"]').tap();
  for (let n = 0; n < 5; n++) {
    await page.locator('[data-action="drop"]').tap();
    await page.waitForTimeout(900);
  }
  await expect(page.getByText('The cairn slips.')).toBeVisible();
  await page.screenshot({ path: 'screenshots/04-gameover.png' });
});
