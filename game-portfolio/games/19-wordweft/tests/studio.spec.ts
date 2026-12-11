import { test, expect, type Page } from '@playwright/test';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
const original = JSON.parse(
  readFileSync(
    new URL('./fixtures/original-opening.json', import.meta.url),
    'utf8',
  ),
);
import {
  bank,
  put,
  select,
  createWeave,
  makePuzzle,
  remaining,
  type Weave,
} from '../src/rules';
import {
  createWordweftHost,
  defaultProgress,
  saveWordweftProgress,
} from '../src/sim/kernel';

const read = (page: Page): Promise<Weave> =>
  page.evaluate(() => JSON.parse(localStorage.getItem('wordweft-save')!).weave);
const shot = async (page: Page, name: string) => {
  await mkdir('evidence/studio/final', { recursive: true });
  await page.screenshot({ path: 'evidence/studio/final/' + name + '.png' });
};

test('restores a pre-remaster checkpoint offline and charges the next check exactly once', async ({
  page,
  context,
}) => {
  await page.addInitScript((value) => {
    if (!sessionStorage.getItem('opening-fixture')) {
      localStorage.setItem('wordweft-save', JSON.stringify(value));
      sessionStorage.setItem('opening-fixture', '1');
    }
  }, original);
  await page.goto('/');
  await page.getByTestId('continue').waitFor();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.getByTestId('continue').click();
  expect(await read(page)).toEqual(original.weave);
  await expect(page.locator('.thread-budget strong')).toHaveText('11');
  await page.getByTestId('check').click();
  const checked = await read(page);
  expect(checked.puzzle).toEqual(original.weave.puzzle);
  expect(checked.board).toEqual(original.weave.board);
  expect(checked.checks).toBe(original.weave.checks + 1);
  await expect(page.locator('.thread-budget strong')).toHaveText('10');
});

test('compact rail, canceled preview, free pencil and keyboard placement preserve the opening', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  const opening = await read(page);
  const a = page.locator('[data-letter="A"]');
  const box = await a.boundingBox(),
    board = await page.getByTestId('game-board').boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(48);
  expect(box!.y + box!.height).toBeLessThan(568);
  expect(board!.width).toBeGreaterThanOrEqual(288);
  for (const cell of await page.locator('[data-cell]').all()) {
    expect((await cell.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  }
  await a.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch' });
  await a.dispatchEvent('pointercancel', {
    pointerId: 7,
    pointerType: 'touch',
  });
  expect((await read(page)).board).toEqual(opening.board);
  await page.getByTestId('pencil').tap();
  await a.tap();
  const pencilled = await read(page);
  expect(pencilled.notes[opening.selected]).toContain('A');
  expect(pencilled.moves).toBe(opening.moves);
  await page.getByTestId('erase').tap();
  expect((await read(page)).notes[opening.selected]).toBeUndefined();
  await page.getByTestId('pencil').tap();
  await page.locator('[data-cell="' + opening.selected + '"]').focus();
  await page.keyboard.press('a');
  const placed = await read(page);
  expect(placed.board[opening.selected]).toBe('A');
  expect(remaining(placed)).toBe(11);
  await expect(page.locator('.feedback')).toContainText('Across and down');
  const selected = page.locator('.selected .cell-letter');
  expect(
    await selected.evaluate((el) => getComputedStyle(el).animationName),
  ).toBe('none');
  for (let i = 0; i < opening.board.length; i++) {
    if (i === opening.selected || opening.board[i]) continue;
    const cell = page.locator('[data-cell="' + i + '"]');
    await cell.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press(opening.puzzle.answer[i]);
  }
  await expect(page.getByTestId('result')).toHaveAttribute(
    'data-outcome',
    'won',
  );
});

test('late sampler, restriction failure and Sprint clock correspond to the saved board', async ({
  page,
}, info) => {
  const w = createWeave(makePuzzle(119));
  const target = Object.keys(w.puzzle.restrictions)
    .map(Number)
    .find(
      (i) =>
        !w.board[i] &&
        w.puzzle.regions
          .find((r) => r.cells.includes(i))!
          .letters.some(
            (c) =>
              'AEIOU'.includes(c) !== (w.puzzle.restrictions[i] === 'vowel'),
          ),
    )!;
  // Stop three paid moves before settlement. Leave a non-vowel token available
  // for the rejection probe on this particular vowel cell.
  const region = w.puzzle.regions.find((r) => r.cells.includes(target))!;
  const wrongCell = region.cells.find(
    (i) => !w.board[i] && !'AEIOU'.includes(w.puzzle.answer[i]),
  )!;
  const spare = w.board.findIndex(
    (c, i) => !c && i !== target && i !== wrongCell,
  );
  for (let i = 0; i < w.board.length; i++) {
    if (w.board[i] || [target, wrongCell, spare].includes(i)) continue;
    select(w, i);
    put(w, w.puzzle.answer[i]);
  }
  const seed = {
    ...defaultProgress(),
    weave: w,
    unlocked: 119,
    tutorial: true,
    settings: { music: false, sfx: false, reducedMotion: true },
  };
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem('installed')) {
      localStorage.setItem('wordweft-save', JSON.stringify(s));
      sessionStorage.setItem('installed', '1');
    }
  }, seed);
  await page.goto('/');
  await page.getByTestId('continue').click();
  await page.locator('[data-cell="' + target + '"]').click();
  const invalid = bank(w, target).find(
    (c) => 'AEIOU'.includes(c) !== (w.puzzle.restrictions[target] === 'vowel'),
  );
  await page.locator('[data-cell="' + target + '"]').focus();
  await page.keyboard.press(invalid!);
  expect((await read(page)).moves).toBe(w.moves);
  await expect(page.locator('.letter-cell.effect-knot')).toHaveAttribute(
    'data-cell',
    String(target),
  );
  await expect(page.locator('.feedback')).toContainText('needs a');
  if (info.project.name === 'chromium') await shot(page, 'restriction');
  for (let i = 0; i < w.board.length; i++) {
    if (i === target || w.board[i]) continue;
    await page.locator('[data-cell="' + i + '"]').click();
    await page.locator('[data-letter="' + w.puzzle.answer[i] + '"]').click();
  }
  if (info.project.name === 'chromium') await shot(page, 'last-book');
  await page.getByTestId('pause').click();
  if (info.project.name === 'chromium') await shot(page, 'paused');
  await page.getByTestId('resume').click();
  await page.getByTestId('pause').click();
  await page.getByRole('button', { name: 'Back to the cover' }).click();
  await page.getByRole('button', { name: /Sprint/ }).click();
  await expect(page.locator('.sprint-clock')).toHaveText(/0:[0-5][1-9]/);
  await page.getByTestId('pause').click();
  const stopped = (await read(page)).seconds;
  expect(stopped).toBeGreaterThan(0);
  await page.waitForTimeout(1100);
  expect((await read(page)).seconds).toBe(stopped);
  await page.getByTestId('resume').click();
  await expect
    .poll(async () => page.locator('.sprint-clock').innerText())
    .not.toBe('0:' + String(Math.floor(stopped)).padStart(2, '0'));
});

test('both browsers decode every independent Opus stem and cue', async ({
  page,
}, info) => {
  await mkdir('evidence/studio', { recursive: true });
  const files = (await readdir('public/studio/sound')).sort();
  expect(files).toHaveLength(36);
  await page.goto('/');
  const report = await page.evaluate(async (paths) => {
    const decoder = new OfflineAudioContext(1, 1, 22050);
    const results = [];
    for (const name of paths) {
      const response = await fetch('./studio/sound/' + name);
      const data = await decoder.decodeAudioData(await response.arrayBuffer());
      results.push({
        name,
        channels: data.numberOfChannels,
        seconds: data.duration,
      });
    }
    return results;
  }, files);
  for (const clip of report) {
    expect(clip.channels).toBe(1);
    if (clip.name.startsWith('book-')) expect(clip.seconds).toBeCloseTo(40, 1);
    if (clip.name.startsWith('room-')) expect(clip.seconds).toBeCloseTo(50, 1);
    expect(clip.seconds).toBeGreaterThan(0.1);
  }
  await writeFile(
    'evidence/studio/' + info.project.name + '-decodes.json',
    JSON.stringify(report, null, 2),
  );
});

for (const mode of ['daily', 'remix'] as const) {
  test(
    mode +
      ' finishes from an offline checkpoint and restores its recorded result',
    async ({ page, context }) => {
      const host = createWordweftHost(99181);
      host.dispatch({
        type: 'START',
        payload: { id: 0, seed: 20261211, mode },
      });
      const run = host.getState().entities.weave!;
      const cells = run.board.flatMap((c, i) => (!c ? [i] : []));
      const last = cells.pop()!;
      for (const i of cells) {
        host.dispatch({ type: 'SELECT', payload: { cell: i } });
        host.dispatch({
          type: 'PUT',
          payload: { letter: run.puzzle.answer[i] },
        });
      }
      const progress = {
        ...saveWordweftProgress(host),
        settings: { music: false, sfx: false, reducedMotion: true },
      };
      await page.addInitScript((s) => {
        if (!sessionStorage.getItem('saved-mode')) {
          localStorage.setItem('wordweft-save', JSON.stringify(s));
          sessionStorage.setItem('saved-mode', '1');
        }
      }, progress);
      await page.goto('/');
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
      });
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      await context.setOffline(true);
      await page.reload();
      await page.getByTestId('continue').click();
      await page.locator('[data-cell="' + last + '"]').click();
      await page
        .locator('[data-letter="' + run.puzzle.answer[last] + '"]')
        .click();
      await expect(page.getByTestId('result')).toHaveAttribute(
        'data-outcome',
        'won',
      );
      const settled = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('wordweft-save')!),
      );
      expect(settled.weave.puzzle).toEqual(run.puzzle);
      expect(settled.recorded).toBe(true);
      if (mode === 'daily')
        expect(settled.daily[String(run.puzzle.seed)].seal).toBe(3);
      await page.reload();
      await page.getByTestId('continue').click();
      expect((await read(page)).score).toBe(settled.weave.score);
      expect((await read(page)).puzzle).toEqual(run.puzzle);
    },
  );
}
