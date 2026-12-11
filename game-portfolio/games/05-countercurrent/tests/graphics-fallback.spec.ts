import { test, expect } from './muted-browser';
test('the complete illustrated racer works without WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind: string, ...args: never[]) {
      return /^webgl/.test(kind) ? null : getContext.call(this, kind, ...args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  await expect(page.locator('#world canvas')).toBeVisible();
  await page.locator('#rudder').tap();
  await expect(page.locator('.race')).not.toHaveClass(/ready/);
});

test('losing a live Three context keeps the held forecast and the current heat', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/?graphics=three');
  await page.getByTestId('new-game').tap();
  const world = page.locator('#world');
  await expect(world).toHaveAttribute('data-renderer', 'three');
  const box = (await page.locator('#rudder').boundingBox())!;
  await page.mouse.move(Math.round(box.x + box.width * 0.75), box.y + box.height / 2);
  await page.mouse.down();
  await page.clock.runFor(64);
  await expect(page.locator('#rudder')).toHaveAttribute('aria-valuenow', '50');
  const before = await world.getAttribute('data-race'),
    preview = await world.locator('canvas').getAttribute('data-preview');
  await page.screenshot({ path: `evidence/remaster/${browserName}-three-held.png` });
  await page
    .locator('canvas.relief')
    .evaluate((el) =>
      (el as HTMLCanvasElement)
        .getContext('webgl2')!
        .getExtension('WEBGL_lose_context')!
        .loseContext(),
    );
  await expect(world).toHaveAttribute('data-renderer', 'canvas');
  expect(await world.getAttribute('data-race')).toBe(before);
  expect(await world.locator('canvas').getAttribute('data-preview')).toBe(preview);
  await expect(page.locator('#rudder')).toHaveAttribute('aria-valuenow', '50');
  await page.screenshot({ path: `evidence/remaster/${browserName}-baked-held.png` });
  await page.mouse.up();
  await page.clock.runFor(160);
  await expect(world.locator('canvas')).not.toHaveAttribute('data-preview', /.+/);
});
