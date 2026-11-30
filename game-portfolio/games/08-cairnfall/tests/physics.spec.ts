import { test, expect } from '@playwright/test';
import { fresh, adaptedPlan, config, trials } from '../src/rules';
for (const trial of [1, 3, 4, 5, 7, 12, 19, 24])
  test(`trial ${trial}: completes the ${config(trial).objective} objective with physical drops`, async ({
    page,
  }, info) => {
    test.setTimeout(90000);
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.addInitScript((s) => {
      if (!localStorage.getItem('redesign-fixture')) {
        localStorage.setItem('cairnfall-save', JSON.stringify(s));
        localStorage.setItem('redesign-fixture', 'yes');
      }
    }, fresh(trial));
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.getByTestId('continue').tap();
    await expect(page.locator('header')).toContainText(`TRIAL ${trial} / ${trials.length}`);
    await expect(page.locator('.hint')).toContainText(config(trial).objective.toUpperCase());
    await page.screenshot({
      path: `evidence/${info.project.name}-trial-${trial}.png`,
      fullPage: true,
    });
    for (const [aim, angle] of adaptedPlan(trial)) {
      const s = await page.evaluate(() => JSON.parse(localStorage.getItem('cairnfall-save')!));
      if (s.ended) break;
      const box = (await page.locator('#c').boundingBox())!;
      const x = box.x + (aim * box.width) / 420,
        y = box.y + 80;
      if (angle === 0) await page.touchscreen.tap(x, y);
      else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x, y + angle * 130);
        await page.mouse.up();
      }
      await page.clock.runFor(11000);
    }
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('cairnfall-save')!));
    expect(saved.ended).toBe('won');
    expect(errors).toEqual([]);
    await page.screenshot({
      path: `evidence/${info.project.name}-trial-${trial}-won.png`,
      fullPage: true,
    });
  });
test('real-time gap bridging settles and failure exhausts a fresh supply', async ({ page }) => {
  test.setTimeout(45000);
  await page.addInitScript((s) => {
    if (!localStorage.getItem('real-fixture')) {
      localStorage.setItem('cairnfall-save', JSON.stringify(s));
      localStorage.setItem('real-fixture', 'yes');
    }
  }, fresh(4));
  await page.goto('/');
  await page.getByTestId('continue').tap();
  for (const aim of [160, 260, 210]) {
    const b = (await page.locator('#c').boundingBox())!;
    await page.touchscreen.tap(b.x + (aim * b.width) / 420, b.y + 80);
    await page.waitForTimeout(3500);
  }
  await expect(page.getByText('The cairn listens.')).toBeVisible();
  await page.getByTestId('back').tap();
  await page.locator('[data-trial="1"]').tap();
  await page.getByTestId('new-game').tap();
  await page.locator('[data-action=lesson]').tap();
  await page.getByTestId('tutorial-start').tap();
  for (let i = 0; i < 13; i++) await page.locator('[data-action=right]').tap();
  for (let n = 0; n < 5; n++) {
    await page.locator('[data-action=drop]').tap();
    await page.waitForTimeout(1000);
  }
  await expect(page.getByText('The cairn slips.')).toBeVisible();
});
