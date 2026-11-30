import { test, expect } from '@playwright/test';
import { policy, type Reign } from '../src/rules';
const KEY = 'crown-and-consequence-save';
async function state(page: import('@playwright/test').Page) {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).run as Reign, KEY);
}
async function start(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByTestId('new-game').click();
  if (await page.getByTestId('tutorial-start').count()) {
    await page.locator('[data-action=lesson]').click();
    await page.getByTestId('tutorial-start').click();
  }
}
test('a complete six-era dynasty uses real decisions, delayed consequences and succession', async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await start(page);
  let r = await state(page);
  const initial = r.seed;
  const arcs = new Set<string>();
  for (let i = 0; i < 130 && r.status !== 'won'; i++) {
    expect(r.status).not.toBe('dead');
    if (r.status === 'era') {
      await page.getByTestId('advance').click();
    } else {
      arcs.add(r.card.split('-')[0]);
      await page.locator(`[data-choice=${policy(r)}]`).click();
    }
    r = await state(page);
    if ([20, 60, 100].includes(r.choices))
      await page.screenshot({
        path: `evidence/${info.project.name}-year-${r.choices}.png`,
        fullPage: true,
      });
  }
  expect(r.seed).toBe(initial);
  expect(r.status).toBe('won');
  expect(r.choices).toBe(120);
  expect(r.fulfilled).toBeGreaterThanOrEqual(10);
  expect(arcs.size).toBe(12);
  await expect(page.getByTestId('result')).toBeVisible();
  await page.screenshot({ path: `evidence/${info.project.name}-legacy.png`, fullPage: true });
  await page.reload();
  await page.getByTestId('continue').click();
  expect((await state(page)).ending).toBe(r.ending);
});
test('one-sided decrees cause a genuine fall; a successor inherits the world', async ({
  page,
}, info) => {
  await start(page);
  let r = await state(page);
  for (let i = 0; i < 60 && r.status === 'court'; i++) {
    await page.locator('[data-choice=right]').click();
    r = await state(page);
  }
  expect(r.status).toBe('dead');
  const flags = [...r.flags],
    choices = r.choices;
  await page.screenshot({ path: `evidence/${info.project.name}-fall.png`, fullPage: true });
  await page.getByTestId('advance').click();
  r = await state(page);
  expect(r.ruler).toBe(2);
  expect(r.flags).toEqual(flags);
  expect(r.choices).toBe(choices);
  expect(r.status).toBe('court');
});
test('horizontal touch swipe makes one decision; a cancelled gesture makes none', async ({
  page,
}) => {
  await start(page);
  const before = await state(page),
    p = page.locator('.petition');
  await p.dispatchEvent('pointerdown', {
    pointerId: 1,
    pointerType: 'touch',
    clientX: 230,
    clientY: 300,
  });
  await p.dispatchEvent('pointercancel', { pointerId: 1, pointerType: 'touch' });
  expect((await state(page)).choices).toBe(before.choices);
  const box = await p.boundingBox();
  await page.mouse.move(box!.x + box!.width * 0.7, box!.y + box!.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width * 0.2, box!.y + box!.height * 0.5, { steps: 8 });
  await page.mouse.up();
  expect((await state(page)).choices).toBe(before.choices + 1);
});
