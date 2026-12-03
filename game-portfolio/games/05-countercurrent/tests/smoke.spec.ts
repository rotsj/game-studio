import { test, expect, type Page } from '@playwright/test';
async function begin(page: Page) {
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
test('launch, pointer feedback, pause, restart and saved continuation', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await begin(page);
  await expect(page.locator('.ghost-gesture')).toBeVisible();
  await page.locator('#rudder').tap();
  await expect(page.locator('.ghost-gesture')).toHaveCount(0);
  await expect(page.locator('.race')).not.toHaveClass(/ready/);
  await page.getByTestId('pause').tap();
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.getByTestId('resume').tap();
  await page.getByTestId('pause').tap();
  await page.getByTestId('restart').tap();
  await expect(page.locator('.race')).toHaveClass(/ready/);
  await page.reload();
  await page.getByTestId('continue').tap();
  await expect(page.getByTestId('resume')).toBeVisible();
  expect(errors).toEqual([]);
});
test('an untouched heat keeps its first-move affordance through pause and reload', async ({
  page,
}) => {
  await page.goto('/');
  await begin(page);
  await expect(page.locator('.race')).toHaveClass(/ready/);
  await expect(page.locator('.ghost-gesture')).toBeVisible();

  // A player can check the pause control before starting. That must not leave a
  // frozen course without its visual first-move cue when they resume.
  await page.getByTestId('pause').tap();
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  expect(await page.locator('.shell').evaluate((el) => (el as HTMLElement).inert)).toBe(true);
  await page.getByTestId('resume').tap();
  await expect(page.locator('.race')).toHaveClass(/ready/);
  await expect(page.locator('.ghost-gesture')).toBeVisible();

  // The just-created, untouched heat is saved, so reopening it must restore the
  // same frozen first frame rather than silently starting its timer.
  await page.reload();
  await page.getByTestId('continue').tap();
  await page.getByTestId('resume').tap();
  await expect(page.locator('.race')).toHaveClass(/ready/);
  await expect(page.locator('.ghost-gesture')).toBeVisible();
  await page.locator('#rudder').tap();
  await expect(page.locator('.race')).not.toHaveClass(/ready/);
});
test('independent audio, reduced motion and hull selection survive reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings', exact: true }).tap();
  await page.getByTestId('music').uncheck();
  await page.getByTestId('sfx').uncheck();
  await page.locator('[data-setting=reducedMotion]').check();
  await page.reload();
  await page.getByRole('button', { name: 'Settings', exact: true }).tap();
  await expect(page.getByTestId('music')).not.toBeChecked();
  await expect(page.getByTestId('sfx')).not.toBeChecked();
  await expect(page.locator('[data-setting=reducedMotion]')).toBeChecked();
  await page.getByTestId('back').tap();
  await page.locator('[data-action=fleet]').tap();
  await page.locator('[data-hull=dart]').tap();
  await page.reload();
  await expect(page.locator('[data-action=fleet]')).toContainText('DART');
  await page.locator('[data-action=credits]').tap();
  await expect(page.getByTestId('back')).toBeVisible();
});
test('all critical controls fit portrait safe areas and narrow devices', async ({ page }) => {
  for (const size of [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 440, height: 956 },
  ]) {
    await page.setViewportSize(size);
    await page.goto('/');
    const launch = await page.getByTestId('new-game').boundingBox();
    expect(launch!.y + launch!.height).toBeLessThanOrEqual(size.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await begin(page);
    for (const locator of [
      page.locator('#rudder'),
      page.getByLabel('Hold to surge'),
      page.getByTestId('pause'),
    ]) {
      const box = (await locator.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.y + box.height).toBeLessThanOrEqual(size.height);
      expect(box.x).toBeGreaterThanOrEqual(0);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1),
    ).toBe(true);
  }
});
test('production offline launch and saved run remain playable', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const manifest = await page.evaluate(() =>
    fetch(document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href).then((r) =>
      r.json(),
    ),
  );
  expect(manifest.display).toBe('standalone');
  expect(manifest.scope).toBe('./');
  await begin(page);
  await page.locator('#rudder').tap();
  await page.getByTestId('pause').tap();
  await context.setOffline(true);
  await page.reload();
  await page.getByTestId('continue').tap();
  await page.getByTestId('resume').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await context.setOffline(false);
});
test('corrupt and denied saves recover and suspension releases input', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('countercurrent-save', '{bad json'));
  await page.goto('/');
  await begin(page);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    };
  });
  await page.locator('#rudder').tap();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.getByTestId('resume').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  expect(errors).toEqual([]);
});
test('cancelled touch releases the helm, and keyboard remains usable', async ({ page }) => {
  await page.goto('/');
  await begin(page);
  const rudder = page.locator('#rudder');
  await rudder.evaluate((el) =>
    el.addEventListener('pointerdown', (e) => {
      (el as HTMLElement).dataset.pointer = String((e as PointerEvent).pointerId);
    }),
  );
  const box = (await rudder.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(rudder).toHaveClass(/held/);
  const pointerId = Number(await rudder.getAttribute('data-pointer'));
  await rudder.dispatchEvent('pointercancel', { pointerId, pointerType: 'mouse' });
  await page.mouse.up();
  await expect(rudder).not.toHaveClass(/held/);
  await rudder.focus();
  await page.keyboard.down('ArrowRight');
  await expect(rudder).toHaveClass(/held/);
  await page.keyboard.up('ArrowRight');
  await expect(rudder).not.toHaveClass(/held/);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('resume')).toBeVisible();
});
