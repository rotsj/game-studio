import { test, expect } from '@playwright/test';
import { restoreCairnHost, type CairnSave } from '../src/sim/host';

test('reload restores kernel settling counters without awarding the same stone twice', async ({
  page,
}) => {
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  await page.locator('[data-action=drop]').tap();
  await page.clock.runFor(2500);
  await page.getByTestId('pause').tap();
  const saved: CairnSave = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('cairnfall-save')!),
  );
  expect(saved.stable).toBe(1);
  expect(saved.score).toBe(10);
  expect(typeof saved.kernel).toBe('string');
  const checkpoint = restoreCairnHost(saved, saved.kernel).getState();
  expect(checkpoint.entities.tracking[saved.bodies[0].id!].settled).toBe(true);

  await page.reload();
  await page.getByTestId('continue').tap();
  await page.getByTestId('pause').tap();
  const restored: CairnSave = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('cairnfall-save')!),
  );
  expect(restoreCairnHost(restored, restored.kernel).getState()).toEqual(checkpoint);

  await page.getByTestId('resume').tap();
  await page.clock.runFor(1500);
  await expect(page.locator('#score')).toHaveText('10');
  await page.locator('[data-action=drop]').tap();
  await page.clock.runFor(3500);
  await expect(page.getByText('The cairn listens.')).toBeVisible();
  expect(errors).toEqual([]);
});
