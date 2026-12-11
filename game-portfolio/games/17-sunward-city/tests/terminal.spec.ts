import { test, expect, type Page } from '@playwright/test';
import { policyRoute, fresh, type City, type Action, SCENARIOS } from '../src/city';
const read = (p: Page) =>
  p.evaluate(() => (window as unknown as { __sunward: { state: () => City } }).__sunward.state());
async function begin(p: Page, id: number) {
  await p.goto('/');
  await p.locator('[data-action="atlas"]').click();
  await p.locator(`[data-charter="${id}"]`).click();
  if (await p.getByTestId('tutorial-start').count()) {
    await p.locator('[data-action="lesson"]').click();
    await p.getByTestId('tutorial-start').click();
  }
  expect((await read(p)).cash).toBe(fresh(id).cash);
}
async function parcel(p: Page, index: number) {
  await p.getByTestId('city-canvas').scrollIntoViewIfNeeded();
  const q = await p.evaluate(
    (i) =>
      (
        window as unknown as { __sunward: { project: (i: number) => { x: number; y: number } } }
      ).__sunward.project(i),
    index,
  );
  await p.mouse.click(q.x, q.y);
}
async function perform(p: Page, a: Action) {
  if (a.type === 'build') {
    await p.locator('[data-action="category:all"]').click();
    await p.locator(`[data-kind="${a.kind}"]`).click();
    await parcel(p, a.index!);
    expect((await read(p)).cells[a.index!].kind, JSON.stringify(a)).toBe(a.kind);
  } else if (a.type === 'advance') await p.getByTestId('advance').click();
  else if (a.type === 'research') {
    await p.locator('[data-action="policies"]').click();
    await p.locator(`[data-research="${a.index}"]`).click();
    expect((await read(p)).research).toContain(a.index);
    await p.getByTestId('back').click();
  } else if (a.type === 'tax') {
    await p.locator('[data-action="budget"]').click();
    while ((await read(p)).tax !== a.value)
      await p.locator(`[data-action="tax:${(await read(p)).tax < a.value! ? '1' : '-1'}"]`).click();
    await p.getByTestId('back').click();
  } else {
    await p.locator('[data-action="erase"]').click();
    await parcel(p, a.index!);
    expect((await read(p)).cells[a.index!].kind).toBeUndefined();
    await p.locator('[data-action="erase"]').click();
  }
}
for (const id of [0, 7, 14, 21, 28, 35])
  test(`real fresh-budget construction fulfills ${SCENARIOS[id].name}`, async ({ page }, info) => {
    test.setTimeout(Number(process.env.SUNWARD_ROUTE_TIMEOUT_MS ?? 120000));
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await begin(page, id);
    for (const a of policyRoute(id)) await perform(page, a);
    const c = await read(page);
    expect(c.status).toBe('won');
    expect(c.month).toBeGreaterThanOrEqual(SCENARIOS[id].days);
    await expect(page.getByText('Charter fulfilled', { exact: true })).toBeVisible();
    await page.screenshot({
      path: `evidence/${info.project.name}-charter-${id + 1}.png`,
      fullPage: true,
    });
    await page.reload();
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem('sunward-city')!).city.status),
    ).toBe('won');
    await page.getByTestId('continue').click();
    await expect(page.getByText('Charter fulfilled', { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  });
test('actual road removal disconnects the network and empty-city neglect loses, then restarts', async ({
  page,
}) => {
  await begin(page, 0);
  await parcel(page, SCENARIOS[0].entrance);
  expect((await read(page)).cells[SCENARIOS[0].entrance].kind).toBe('road');
  await page.locator('[data-action="erase"]').click();
  await parcel(page, SCENARIOS[0].entrance);
  expect((await read(page)).cells[SCENARIOS[0].entrance].kind).toBeUndefined();
  for (let month = 0; month < 20 && (await read(page)).status === 'active'; month++)
    await page.getByTestId('advance').click();
  expect((await read(page)).status).toBe('lost');
  await page.getByTestId('restart').click();
  expect((await read(page)).month).toBe(0);
  expect((await read(page)).cells.every((x) => !x.kind)).toBe(true);
});
test('sandbox does not auto-complete and daily uses a repeatable UTC charter', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-action="sandbox"]').click();
  if (await page.getByTestId('tutorial-start').count()) {
    await page.locator('[data-action="lesson"]').click();
    await page.getByTestId('tutorial-start').click();
  }
  expect((await read(page)).mode).toBe('sandbox');
  await page.getByTestId('pause').click();
  await page.locator('[data-action="home"]').click();
  await page.locator('[data-action="daily"]').click();
  const c = await read(page);
  expect(c.mode).toBe('daily');
  expect(c.scenario).toBe(Number(new Date().toISOString().slice(0, 10).replaceAll('-', '')) % 36);
});
