import { test, expect } from '@playwright/test';
import { campaignRoutes as routes } from './routes';
import type { State } from '../src/rules';
const key = 'tint-tactics-save';
async function state(page: import('@playwright/test').Page) {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).run as State, key);
}
async function lesson(page: import('@playwright/test').Page) {
  if (await page.getByTestId('tutorial-start').count()) {
    await page.locator('[data-action=lesson]').click();
    await page.getByTestId('tutorial-start').click();
  }
}
test('all48contracts finish through visible direction controls across six mechanical families', async ({
  page,
}, info) => {
  test.setTimeout(240000);
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await lesson(page);
  for (let id = 0; id < 48; id++) {
    for (const dir of routes[id].solution) await page.locator(`[data-dir=${dir}]`).click();
    const r = await state(page);
    expect(r.puzzle.id).toBe(id);
    expect(r.status).toBe('won');
    expect(r.moves).toBe(r.puzzle.par);
    if ([0, 23, 47].includes(id))
      await page.screenshot({
        path: `evidence/${info.project.name}-contract-${id + 1}.png`,
        fullPage: true,
      });
    if (id < 47) await page.locator('[data-action=next]').click();
  }
  const stars = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).stars, key);
  expect(stars).toEqual(Array(48).fill(3));
});
test('poor moves really exhaust a contract and undo restores its previous board', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await lesson(page);
  for (let i = 0; i < 100 && (await state(page)).status === 'active'; i++)
    await page.locator(`[data-dir=${['up', 'right', 'down', 'left'][i % 4]}]`).click();
  const lost = await state(page);
  expect(lost.status).toBe('lost');
  await page.locator('[data-action=undo]').click();
  const restored = await state(page);
  expect(restored.status).toBe('active');
  expect(restored.moves).toBe(lost.moves - 1);
  await page.reload();
  await page.getByTestId('continue').click();
  expect((await state(page)).board).toEqual(restored.board);
});
test('cancelled drags do not move tiles; a completed swipe moves once', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await lesson(page);
  const board = page.getByTestId('game-board'),
    r = await state(page);
  await board.dispatchEvent('pointercancel', { pointerId: 1 });
  expect((await state(page)).moves).toBe(r.moves);
  const d = routes[0].solution[0],
    b = (await board.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    b.x + b.width / 2 + (d === 'right' ? 90 : d === 'left' ? -90 : 0),
    b.y + b.height / 2 + (d === 'down' ? 90 : d === 'up' ? -90 : 0),
    { steps: 5 },
  );
  await page.mouse.up();
  expect((await state(page)).moves).toBe(1);
});
test('daily and endless entry points use their actual seeded game modes', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-action=daily]').click();
  await lesson(page);
  expect((await state(page)).mode).toBe('daily');
  await page.getByTestId('pause').click();
  await page.locator('[data-action=home]').click();
  await page.locator('[data-action=endless]').click();
  const before = await state(page);
  await page.locator('[data-dir=left]').click();
  const r = await state(page);
  expect(r.mode).toBe('endless');
  expect(r.moves).toBe(1);
  expect(r.seed).not.toBe(before.seed);
});

test('Up, Undo and a captured swipe agree, including cancellation after a live preview', async ({page})=>{
  await page.goto('/');await page.getByTestId('new-game').click();
  const first=await state(page);
  await page.locator('[data-dir=up]').click();
  const applied=await state(page);
  await page.locator('[data-action=undo]').click();
  expect((await state(page)).board).toEqual(first.board);
  const el=page.getByTestId('game-board'), b=(await el.boundingBox())!;
  const x=b.x+b.width*.5,y=b.y+b.height*.65;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-70);
  await expect(el.locator('.drag-preview-layer use')).toHaveCount(1);
  // Mouse pointer IDs differ between the engines. Cancel the captured pointer.
  await el.evaluate(node=>{
    for(let id=0;id<10;id++)if(node.hasPointerCapture(id))node.dispatchEvent(new PointerEvent('pointercancel',{pointerId:id,bubbles:true}));
  });
  await page.mouse.up();
  expect((await state(page)).moves).toBe(0);
  await expect(el.locator('.drag-preview-layer use')).toHaveCount(0);
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-70);await page.mouse.up();
  expect((await state(page)).board).toEqual(applied.board);
  expect((await state(page)).phase).toBe(applied.phase);
  expect((await state(page)).moves).toBe(1);
});
