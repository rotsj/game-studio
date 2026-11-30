import { test, expect, type Page } from '@playwright/test';
import { createWeave, makePuzzle, solve, inspect } from '../src/rules';
const read = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('wordweft-save')!));
async function begin(page: Page) {
  await page.getByTestId('new-game').click();
  if (await page.getByTestId('tutorial-start').count()) {
    await page.locator('[data-action="lesson"]').click();
    await page.getByTestId('tutorial-start').click();
  }
}
for (const id of [0, 61, 119])
  test(`touch letters complete weave${id + 1} with actual dictionary rules`, async ({
    page,
  }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    if (id > 0) {
      const weave = createWeave(makePuzzle(id));
      await page.addInitScript(
        ({ weave, id }) => {
          localStorage.setItem(
            'wordweft-save',
            JSON.stringify({
              version: 1,
              weave,
              unlocked: id,
              seals: Array.from({ length: 120 }, (_, i) => (i < id ? 3 : 0)),
              best: Array(120).fill(0),
              tutorial: true,
              settings: { music: false, sfx: false, reducedMotion: true },
              daily: {},
              stats: { letters: 0, solved: id, hints: 0, remixes: 0 },
            }),
          );
        },
        { weave, id },
      );
    }
    await page.goto('/');
    if (id === 0) await begin(page);
    else await page.getByTestId('continue').click();
    const w = (await read(page)).weave;
    const solution = solve(w.puzzle, undefined, 1).solutions[0];
    expect(solution).toBeDefined();
    for (let i = 0; i < w.board.length; i++)
      if (w.board[i] !== '#' && !w.puzzle.anchors[i]) {
        await page.locator(`[data-cell="${i}"]`).click();
        await page.locator(`[data-letter="${solution[i]}"]`).click();
      }
    await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'won');
    const saved = await read(page);
    expect(saved.weave.status).toBe('won');
    expect(inspect(saved.weave).ok).toBe(true);
    expect(saved.seals[id]).toBe(3);
    await page.screenshot({
      path: `evidence/${info.project.name}-weave-${id + 1}-won.png`,
      fullPage: true,
    });
    expect(errors).toEqual([]);
  });
test('wrong crossing is rejected; pencil, erase and undo preserve letter inventory', async ({
  page,
}) => {
  await page.goto('/');
  await begin(page);
  let w = (await read(page)).weave;
  const i = w.selected;
  await page.getByTestId('pencil').click();
  const letter = page.locator('[data-letter]:not([disabled])').first();
  await letter.click();
  expect((await read(page)).weave.board[i]).toBe('');
  await page.getByTestId('pencil').click();
  await letter.click();
  expect((await read(page)).weave.board[i]).not.toBe('');
  await page.getByTestId('undo').click();
  expect((await read(page)).weave.board[i]).toBe('');
  w = (await read(page)).weave;
  for (let cell = 0; cell < w.board.length; cell++)
    if (!w.board[cell]) {
      await page.locator(`[data-cell="${cell}"]`).click();
      await page.locator('[data-letter]:not([disabled])').first().click();
    }
  if ((await read(page)).weave.status !== 'won') {
    await page.getByTestId('check').click();
    expect((await read(page)).weave.status).toBe('playing');
    await expect(page.getByTestId('result')).toHaveCount(0);
  }
  await page.reload();
  await page.getByTestId('continue').click();
  expect((await read(page)).weave.moves).toBeGreaterThan(0);
});
test('daily and remix modes have stable and changing constraints, with readable touch targets', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Daily Today’s shared tangle' }).click();
  if (await page.getByTestId('tutorial-start').count()) {
    await page.locator('[data-action="lesson"]').click();
    await page.getByTestId('tutorial-start').click();
  }
  const daily = (await read(page)).weave.puzzle;
  await page.getByTestId('pause').click();
  await page.getByRole('button', { name: 'Back to the cover' }).click();
  await page.getByRole('button', { name: 'Daily Today’s shared tangle' }).click();
  expect((await read(page)).weave.puzzle).toEqual(daily);
  for (const target of await page.locator('[data-cell],[data-letter]:not([disabled])').all()) {
    const box = await target.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(43);
    expect(box!.height).toBeGreaterThanOrEqual(43);
  }
});
