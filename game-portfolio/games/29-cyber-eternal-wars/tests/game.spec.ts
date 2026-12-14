import { test, expect, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // Exercise Web Audio without sending audio to either browser's device.
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (
      this: AudioNode,
      destination: AudioNode | AudioParam,
      output?: number,
      input?: number,
    ) => AudioNode | void;
    AudioNode.prototype.connect = function (
      this: AudioNode,
      destination: AudioNode | AudioParam,
      output?: number,
      input?: number,
    ) {
      if (destination instanceof AudioDestinationNode) return destination;
      return destination instanceof AudioNode
        ? connect.call(this, destination, output, input)
        : connect.call(this, destination, output);
    } as AudioNode['connect'];
  });
  await page.goto('/');
});

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).tap();

test('touch battle, alt card, resource carry, saved turn and offline resume', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await press(page, 'Campaign');
  await press(page, 'Deploy');
  const board = page.getByTestId('game-board');
  const energy = page.locator('.power strong');
  await expect(board).toHaveAttribute('data-turn', '1');
  await expect(page.locator('.card')).toHaveCount(4);
  await expect(energy).toHaveText('4/10');
  await press(page, 'Transform Voltstrider');
  const strafe = page.getByRole('button', { name: /Supersonic Strafe/ });
  await expect(strafe).toBeEnabled();
  await strafe.tap();
  await expect(page.locator('.target')).toHaveCount(3);
  const target = page.locator('[data-target="3"]');
  const box = await target.boundingBox();
  await page.touchscreen.tap(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await expect(energy).toHaveText('3/10');
  await expect(page.locator('.card')).toHaveCount(3);
  await press(page, 'End turn');
  await expect(board).toHaveAttribute('data-turn', '2');
  await expect(energy).toHaveText('6/10');
  const hand = await page.locator('.card').allTextContents();
  await press(page, 'Pause');
  await press(page, 'Save and exit');
  await expect(page.getByRole('heading', { name: 'Cyber Eternal Wars' })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await press(page, 'Resume campaign');
  await expect(board).toHaveAttribute('data-turn', '2');
  await expect(energy).toHaveText('6/10');
  expect(await page.locator('.card').allTextContents()).toEqual(hand);
  expect(errors).toEqual([]);
});

test('audio settings, invalid import protection, squad swaps and mode navigation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await press(page, 'Settings');
  await press(page, 'Music on');
  await press(page, 'SFX on');
  await page
    .locator('input[type=file]')
    .setInputFiles({
      name: 'invalid.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{}'),
    });
  await expect(page.getByRole('status')).toContainText('unchanged');
  await press(page, 'Close');
  await press(page, 'Skirmish');
  await press(page, 'prime');
  await page.locator('.squad').first().getByRole('button').first().tap();
  await page.locator('.picker button').first().tap();
  await expect(page.locator('.squad').first()).toContainText('Aegis');
  await press(page, 'Back to menu');
  await press(page, 'Gauntlet');
  await expect(page.getByText('Endless Gauntlet')).toBeVisible();
  await page.reload();
  await press(page, 'Settings');
  await expect(page.getByRole('button', { name: 'Music off' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'SFX off' })).toBeVisible();
});

test('hangar turntable changes models and transforms', async ({ page }) => {
  await press(page, 'Hangar');
  await press(page, 'Nightwing');
  await press(page, 'Test transform');
  await expect(page.getByText(/Stealth Jet/)).toBeVisible();
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByRole('button', { name: /Upgrade/ })).toBeDisabled();
});
