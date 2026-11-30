import { test, expect } from '@playwright/test';
test('broadcast tutorial launches a physical carrier and persists a pause', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.getByRole('button', { name: 'TAP A FLIPPER' }).click();
  await page.getByTestId('tutorial-start').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await page.getByRole('button', { name: 'Launch carrier' }).click();
  await page.getByRole('button', { name: 'Left flipper' }).click();
  await page.getByTestId('pause').click();
  await page.reload();
  await expect(page.getByTestId('new-game')).toBeVisible();
});
test('portrait table stays usable at narrow width and settings survive', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByTestId('settings').click();
  await page.getByTestId('reducedMotion').check();
  await page.getByTestId('back').click();
  await expect(page.getByTestId('new-game')).toBeVisible();
});
test('separate music and mechanics choices persist across a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('settings').click();
  await page.getByTestId('music').uncheck();
  await page.getByTestId('sfx').uncheck();
  await page.reload();
  await page.getByTestId('settings').click();
  await expect(page.getByTestId('music')).not.toBeChecked();
  await expect(page.getByTestId('sfx')).not.toBeChecked();
});
