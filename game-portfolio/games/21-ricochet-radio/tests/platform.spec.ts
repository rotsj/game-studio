import { test, expect } from '@playwright/test';
test('settings persist and unavailable storage keeps a session playable', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('settings').click();
  await page.getByTestId('music').uncheck();
  await page.getByTestId('sfx').uncheck();
  await page.reload();
  await page.getByTestId('settings').click();
  await expect(page.getByTestId('music')).not.toBeChecked();
  await expect(page.getByTestId('sfx')).not.toBeChecked();
});
test('storage denial degrades without blocking tutorial or play', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('denied');
      },
    }),
  );
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.getByRole('button', { name: 'TAP A FLIPPER' }).click();
  await page.getByTestId('tutorial-start').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
});
for (const payload of ['{broken', JSON.stringify({ v: 1, station: 99 })])
  test(`corrupt or incompatible saved cabinet recovers: ${payload}`, async ({ page }) => {
    await page.addInitScript(
      (value) => localStorage.setItem('ricochet-radio-save', value),
      payload,
    );
    await page.goto('/');
    await expect(page.getByTestId('new-game')).toBeVisible();
    await page.getByTestId('new-game').tap();
    await page.getByRole('button', { name: 'TAP A FLIPPER' }).tap();
    await page.getByTestId('tutorial-start').tap();
    await expect(page.getByTestId('game-board')).toBeVisible();
  });
test('backgrounding pauses the real table without ongoing simulation', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  await page.getByRole('button', { name: 'TAP A FLIPPER' }).tap();
  await page.getByTestId('tutorial-start').tap();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByRole('dialog')).toContainText('Pause the dial.');
  const ticks = await page.evaluate(
    () =>
      (
        window as unknown as { __radio: { state: () => { physics: { ticks: number } } } }
      ).__radio.state().physics.ticks,
  );
  await page.clock.runFor(5000);
  expect(
    await page.evaluate(
      () =>
        (
          window as unknown as { __radio: { state: () => { physics: { ticks: number } } } }
        ).__radio.state().physics.ticks,
    ),
  ).toBe(ticks);
});
