import { test, expect, type Page } from '@playwright/test';
import { choose } from './policy';
import type { Factory } from '../src/factory';
const state = (page: Page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem('lucky-factory')!).run as Factory,
  );
async function start(page: Page) {
  await page.goto('/');
  // Keep the full-campaign fixture on a verified nullbound winning seed.
  await page.getByTestId('seed').fill('1');
  await page.getByTestId('new-game').click();
  if (await page.getByTestId('tutorial-start').count()) {
    await page.locator('[data-action=lesson]').click();
    await page.getByTestId('tutorial-start').click();
  }
}
async function choices(page: Page) {
  let before = await state(page),
    target = structuredClone(before);
  choose(target);
  if (before.drafts) {
    const added = target.bag.find((p) => p.uid === before.nextUid);
    if (added) await page.locator(`[data-draft="${added.id}"]`).click();
    else await page.locator('[data-skip=part]').click();
  }
  before = await state(page);
  if (before.machineCredits) {
    const addition = target.machines.find(
      (id) => !before.machines.includes(id),
    );
    if (addition) {
      const index = target.machines.indexOf(addition);
      if (before.machines.length === 4)
        await page.locator('.machine-belt button').nth(index).click();
      await page.locator(`[data-machine="${addition}"]`).click();
    } else await page.locator('[data-skip=machine]').click();
  }
  before = await state(page);
  const removed = before.bag.filter(
    (p) => !target.bag.some((q) => q.uid === p.uid),
  );
  if (removed.length) {
    await page.getByRole('button', { name: /Bag ·/ }).click();
    for (const p of removed)
      await page.locator(`[data-remove="${p.uid}"]`).click();
    await page.getByTestId('back').click();
  }
}
test('one legal factory pays all20contracts through real draft, machine, removal and spin decisions', async ({
  page,
}, info) => {
  test.setTimeout(Number(process.env.LUCKY_CAMPAIGN_TIMEOUT_MS) || 240000);
  await start(page);
  for (let i = 0; i < 80; i++) {
    await choices(page);
    await page.getByTestId('spin').click();
    const r = await state(page);
    const records = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('lucky-factory')!).receipt
          .records as import('../src/factory').ProductionRecord[],
    );
    expect(records[0].kind).toBe('draw');
    expect(
      records
        .filter((row) => row.kind !== 'rent')
        .reduce((n, row) => n + row.coins, 0),
    ).toBe(r.lastPayout);
    if ((i + 1) % 4 === 0)
      expect(records.at(-1)).toMatchObject({
        kind: 'rent',
        coins: -r.paid.at(-1)!,
      });
    expect(r.status, `shift${i + 1}`).not.toBe('lost');
    if ([15, 47, 79].includes(i))
      await page.screenshot({
        path: `evidence/${info.project.name}-shift-${i + 1}.png`,
        fullPage: true,
      });
  }
  const won = await state(page);
  expect(won.status).toBe('won');
  expect(won.contract).toBe(20);
  expect(won.paid).toHaveLength(20);
  await page.reload();
  await page.getByTestId('continue').click();
  expect((await state(page)).status).toBe('won');
  await page.getByTestId('endless-continue').click();
  await choices(page);
  await page.getByTestId('spin').click();
  expect((await state(page)).spins).toBe(81);
  expect((await state(page)).mode).toBe('endless');
});
test('skipping all improvements causes actual insolvency, with no full-bag protection', async ({
  page,
}, info) => {
  await start(page);
  for (let i = 0; i < 80 && (await state(page)).status === 'active'; i++) {
    if (await page.locator('[data-skip=part]').count())
      await page.locator('[data-skip=part]').click();
    if (await page.locator('[data-skip=machine]').count())
      await page.locator('[data-skip=machine]').click();
    await page.getByTestId('spin').click();
  }
  expect((await state(page)).status).toBe('lost');
  expect((await state(page)).cash).toBeLessThan(0);
  await page.screenshot({
    path: `evidence/${info.project.name}-insolvency.png`,
    fullPage: true,
  });
});
