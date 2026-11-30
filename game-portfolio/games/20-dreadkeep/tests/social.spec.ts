import { test, expect } from '@playwright/test';
test('wardrobe locks earned cosmetics and preserves the original free appearance', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('[data-action="wardrobe"]').click();
  await expect(page.getByText('Six castle facades')).toBeVisible();
  await expect(page.locator('[data-kind="facade"][data-id="moss"]')).toBeDisabled();
  await page.locator('[data-kind="facade"][data-id="original"]').click();
  await page.reload();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('dreadkeep-save')!).appearance),
  ).toEqual({ facade: 'original', captive: 'regal' });
});
test('friend links use the requested equal daily and online unavailability leaves local play available', async ({
  page,
}) => {
  await page.goto('/#daily=20261117');
  await page.locator('[data-action="friend-daily"]').click();
  while (await page.locator('[data-action-lesson]').count())
    await page.locator('[data-action-lesson]').click();
  await page.getByTestId('tutorial-start').click();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('dreadkeep-save')!).run.seed),
  ).toBe(20261117);
  await page.getByTestId('pause').click();
  await page.locator('[data-action="menu"]').click();
  await page.route('**/api/leaderboard?*', (r) =>
    r.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Unavailable' }),
    }),
  );
  await page.locator('[data-action="leaderboard"]').click();
  await expect(page.locator('.online-status')).toContainText('local daily records');
  await page.getByTestId('back').click();
  await expect(page.getByTestId('continue')).toBeVisible();
});
