import { expect, test, type Page } from '@playwright/test';
import { planAction, type Run } from '../src/rules';
const state = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('ashen-expedition-save')!).run as Run);
async function begin(page: Page) {
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.getByTestId('seed').fill('101');
  await page.locator('[data-class=seeker]').click();
  if (await page.getByTestId('tutorial-start').count()) {
    await page.locator('[data-action=lesson]').click();
    await page.getByTestId('tutorial-start').click();
  }
}
test('real controls traverse25floors and defeat all guardians to a saved terminal victory', async ({
  page,
}, info) => {
  // The same full control sequence also runs on the software-rendered WebKit host.
  test.setTimeout(900000);
  await begin(page);
  let r = await state(page),
    last = 1;
  for (let i = 0; i < 1800 && r.status === 'active'; i++) {
    const a = planAction(r);
    if (a.kind === 'item' || a.kind === 'talent') {
      await page.getByTestId('satchel').click();
      await page
        .locator(a.kind === 'item' ? `[data-item="${a.index}"]` : `[data-talent="${a.index}"]`)
        .click();
      await page.getByTestId('back').click();
    } else if (a.kind === 'descend') await page.locator('[data-action=descend]').click();
    else {
      const dir =
        a.dx === 1
          ? 'right'
          : a.dx === -1
            ? 'left'
            : a.dy === 1
              ? 'down'
              : a.dy === -1
                ? 'up'
                : null;
      await page.locator(dir ? `[data-dir=${dir}]` : '[data-action=wait]').click();
    }
    r = await state(page);
    if (r.floor !== last) {
      expect(r.player.x).toBe(1);
      expect(r.player.y).toBe(9);
      last = r.floor;
      if ([5, 13, 25].includes(r.floor))
        await page.screenshot({
          path: `evidence/${info.project.name}-floor-${r.floor}.png`,
          fullPage: true,
        });
    }
  }
  expect(r.floor).toBe(25);
  expect(r.status).toBe('won');
  expect(r.turns).toBeGreaterThan(300);
  expect(r.talents.length).toBeGreaterThan(8);
  await page.screenshot({
    path: `evidence/${info.project.name}-sun-recovered.png`,
    fullPage: true,
  });
  await page.reload();
  await page.getByTestId('continue').click();
  expect((await state(page)).status).toBe('won');
});
test('waiting without supplies genuinely loses; restart requires a fresh class choice', async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await begin(page);
  for (let n = 0; n < 120 && (await state(page)).status === 'active'; n++)
    await page.locator('[data-action=wait]').click();
  expect((await state(page)).status).toBe('lost');
  expect((await state(page)).player.hp).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `evidence/${info.project.name}-lost.png`, fullPage: true });
  await page.getByTestId('restart').click();
  await expect(page.locator('[data-class=vanguard]')).toBeVisible();
});
