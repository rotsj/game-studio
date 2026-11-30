import { test, expect } from '@playwright/test';
import { commissions, marketFor, type State, type Action } from '../src/rules';
test('an adapted multi-market workshop earns the mark; repeating one order does not', async ({
  page,
}, info) => {
  test.setTimeout(60000);
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.getByTestId('tutorial-start').click();
  const labels: Record<Action, string> = {
    dig: 'Wedge',
    split: 'Split',
    glaze: 'Grind',
    stoke: 'Stoke',
    cool: 'Cool',
    upgrade: 'Choose specialty',
    fire: 'Fire Dawn cups',
  };
  // The former v1 policy selected Dawn cups forever. It cannot satisfy the three-family mark;
  // this policy reads the rotating market and changes recipe/heat plan after each delivery.
  for (let i = 0; i < 40; i++) {
    const s: State = await page.evaluate(
      () => JSON.parse(localStorage.getItem('kilnkeeper-save')!).state,
    );
    if (s.ended) break;
    const orderId =
      s.market
        .filter((id) => !s.completed[id])
        .sort(
          (a, b) =>
            commissions[a].clay + commissions[a].glaze - commissions[b].clay - commissions[b].glaze,
        )[0] ?? s.market[0];
    await page.locator('#commission').selectOption(String(orderId));
    const order = commissions[orderId];
    const action: Action =
      s.clay < order.clay
        ? 'dig'
        : s.glaze < order.glaze
          ? 'glaze'
          : s.fuel < 1
            ? 'split'
            : s.heat < order.heat
              ? 'stoke'
              : s.heat > order.heat + 3
                ? 'cool'
                : 'fire';
    await page
      .getByRole('button', {
        name: action === 'fire' ? /^Fire / : new RegExp('^' + labels[action]),
      })
      .click();
    if (i === 2 || i === 12 || i === 25)
      await page.screenshot({
        path: `evidence/${info.project.name}-${i === 2 ? 'early' : i === 12 ? 'mid' : 'late'}.png`,
        fullPage: true,
      });
  }
  await expect(page.getByRole('heading', { name: 'Your maker’s mark.' })).toBeVisible();
  await page.screenshot({ path: `evidence/${info.project.name}-victory.png`, fullPage: true });
  await page.getByTestId('restart').click();
  await page.getByTestId('tutorial-start').click();
  // A whole season of gathering (the old no-plan policy) spends the calendar without contracts.
  for (let i = 0; i < 40; i++) await page.getByRole('button', { name: /^Wedge/ }).click();
  await expect(page.getByRole('heading', { name: 'A wiser pair of hands.' })).toBeVisible();
  await page.screenshot({ path: `evidence/${info.project.name}-failure.png`, fullPage: true });
});
test('both authored recipes and a permanent workshop specialization are usable in the browser', async ({
  page,
}, info) => {
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.getByTestId('tutorial-start').click();
  await expect(page.locator('#commission')).toContainText('SMOKE');
  const brightIndex = marketFor(83491, 0).find((i) => commissions[i].recipe === 'bright')!;
  await page.locator('#commission').selectOption(String(brightIndex));
  await expect(page.locator('.order')).toContainText('BRIGHT');
  await page.getByRole('button', { name: /^Goldwood flue/ }).click();
  await expect(page.locator('.kiln')).toContainText('FLUE');
  await expect(page.getByRole('button', { name: /^Clay press/ })).toHaveCount(0);
  await page.screenshot({ path: `evidence/${info.project.name}-flue-choice.png`, fullPage: true });
});
