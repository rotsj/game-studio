import { test, expect } from '@playwright/test';
import { fresh } from '../src/rules';

test('cancellation, tilt controls, captions and the compact field survive repeated input', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.getByTestId('settings').tap();
  await expect(page.getByTestId('reducedMotion')).toBeChecked();
  await page.getByTestId('contrast').check();
  await page.getByTestId('back').tap();
  await page.getByTestId('new-game').tap();
  await expect(page.locator('#app')).toHaveClass(/contrast/);
  const c = page.locator('#c'),
    rect = (await c.boundingBox())!;
  const drop = (await page.locator('[data-action=drop]').boundingBox())!;
  expect(rect.height).toBeGreaterThanOrEqual(280);
  expect(drop.y + drop.height).toBeLessThanOrEqual(568);
  await page.mouse.move(rect.x + rect.width / 2, rect.y + 50);
  await page.mouse.down();
  await c.evaluate((el) => {
    const id = Array.from({ length: 10 }, (_, i) => i).find((i) => el.hasPointerCapture(i)) ?? 1;
    el.dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, bubbles: true }));
  });
  await page.mouse.up();
  await expect(page.locator('#supply')).toHaveText('5');
  for (const action of ['tilt-right', 'tilt-right', 'tilt-left'])
    await page.locator('[data-action=' + action + ']').tap();
  await expect(page.locator('#tilt-readout')).toHaveText('5°');
  await page.locator('[data-action=level]').tap();
  await expect(page.locator('#tilt-readout')).toHaveText('0°');
  await page.locator('[data-action=drop]').tap();
  await expect(page.locator('#supply')).toHaveText('4');
});

test('exhaustion waits for the remaining live stone after restoring a mid-drop v4 save', async ({
  page,
}) => {
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  const box = (await page.locator('#c').boundingBox())!;
  for (let n = 0; n < 4; n++) {
    await page.touchscreen.tap(box.x + (400 / 420) * box.width, box.y + 80);
    await page.clock.runFor(950);
  }
  await page.touchscreen.tap(box.x + box.width / 2, box.y + 80);
  await page.clock.runFor(64);
  await page.getByTestId('pause').tap();
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('cairnfall-save')!));
  const saved = await state();
  expect(saved.stones).toBe(0);
  expect(saved.bodies).toHaveLength(1);
  expect(saved.bodies[0].vy).toBeGreaterThan(0);
  expect(saved.ended).toBeUndefined();
  await page.reload();
  await page.getByTestId('continue').tap();
  await page.clock.runFor(1600);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.clock.runFor(1200);
  await expect(page.getByText('The cairn slips.')).toBeVisible();
  expect((await state()).stable).toBe(1);
});

test('all local plates and Ogg sources decode, including late-course assets offline', async ({
  page,
  context,
}) => {
  test.setTimeout(80000);
  await page.addInitScript(
    (s) => localStorage.setItem('cairnfall-save', JSON.stringify(s)),
    fresh(24),
  );
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.getByTestId('continue').tap();
  await expect(page.locator('.head-title')).toHaveText('Open Horizon');
  await expect
    .poll(() =>
      page
        .locator('.world picture img')
        .evaluate((image) => (image as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  const failures = await page.evaluate(async () => {
    const failed: string[] = [];
    const cues = await fetch('./audio/cues.json').then((r) => r.json());
    const ac = new AudioContext();
    for (const [id, meta] of Object.entries(cues.files)) {
      try {
        const data = await fetch('./audio/' + id + '.ogg').then((r) => r.arrayBuffer());
        const buffer = await ac.decodeAudioData(data);
        if (Math.abs(buffer.duration - (meta as { seconds: number }).seconds) > 0.12)
          failed.push(id);
      } catch {
        failed.push(id);
      }
    }
    await ac.close();
    for (const name of [
      ...Array.from({ length: 6 }, (_, i) => 'sky-' + i + '.avif'),
      ...Array.from({ length: 6 }, (_, i) => 'view-' + i + '.webp'),
      ...Array.from({ length: 16 }, (_, i) => 'normal-' + i + '.webp'),
      ...Array.from({ length: 16 }, (_, i) => 'rock-' + i + '.webp'),
    ]) {
      try {
        const img = new Image();
        img.src = './field/' + name;
        await img.decode();
      } catch {
        failed.push(name);
      }
    }
    return failed;
  });
  expect(failures).toEqual([]);
  await page.locator('[data-action=drop]').tap();
  await expect(page.locator('#supply')).toHaveText(String(fresh(24).stones - 1));
  await context.setOffline(false);
});
