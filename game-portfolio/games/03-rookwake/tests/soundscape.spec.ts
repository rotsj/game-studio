import { test, expect } from '@playwright/test';

test('installed weather and score loop offline, stop on pause and resume from a gesture', async ({
  page,
  context,
}) => {
  await page.addInitScript(() => {
    const events: { duration: number; ended: boolean }[] = [];
    Object.assign(window, { playback: events });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop && this.buffer) {
        const event = { duration: this.buffer.duration, ended: false };
        events.push(event);
        this.addEventListener('ended', () => (event.ended = true));
      }
      return start.apply(this, args);
    };
  });
  const playback = () =>
    page.evaluate(
      () => (window as unknown as { playback: { duration: number; ended: boolean }[] }).playback,
    );
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByTestId('chart').click();
  await page.getByTestId('settings').click();
  await page.getByTestId('music').setChecked(true);
  await page.getByTestId('sfx').setChecked(false);
  await page.getByTestId('back').first().click();
  await page.getByTestId('continue').click();
  await expect
    .poll(async () => (await playback()).map((e) => Math.round(e.duration)).sort((a, b) => a - b))
    .toEqual([30, 80]);
  await page.locator('[data-cell="2,3"]').click();
  expect(await playback()).toHaveLength(2);
  await page.getByTestId('pause').click();
  await page.getByTestId('resume').click();
  await expect.poll(async () => (await playback()).filter((e) => e.ended).length).toBe(2);
  await expect.poll(async () => (await playback()).filter((e) => !e.ended).length).toBe(2);
});
