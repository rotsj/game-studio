import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { newGame, slide, type Puzzle, type State } from '../src/rules';

const puzzles = JSON.parse(
  readFileSync(new URL('../src/puzzles.json', import.meta.url), 'utf8'),
) as Puzzle[];

const saveKey = 'tint-tactics-save';

type ProgressFixture = {
  version: 1;
  run: State | null;
  stars: number[];
  best: number;
  played: number;
  hints: number;
  undos: number;
  tutorial: boolean;
  difficulty: 0 | 1 | 2;
  daily: Record<string, number>;
  recorded: boolean;
  kernel?: string;
};

function legacyProgress(run: State, kernel?: string): ProgressFixture {
  return {
    version: 1,
    run,
    stars: [3, 2, 1, ...Array(45).fill(0)],
    best: 432,
    played: 7,
    hints: 2,
    undos: 1,
    tutorial: true,
    difficulty: 1,
    daily: { '20261204': 3 },
    recorded: false,
    ...(kernel === undefined ? {} : { kernel }),
  };
}

async function installStorage(page: Page, save: ProgressFixture) {
  await page.addInitScript(
    ({ progress, audio }) => {
      localStorage.setItem('tint-tactics-save', JSON.stringify(progress));
      localStorage.setItem('tint-tactics-audio', JSON.stringify(audio));
    },
    {
      progress: save,
      audio: { music: false, sfx: true, reducedMotion: true },
    },
  );
}

async function storedProgress(page: Page): Promise<ProgressFixture> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as ProgressFixture, saveKey);
}

async function playFirstLegalEndlessMove(page: Page): Promise<string> {
  for (const direction of ['left', 'right', 'up', 'down']) {
    const before = await storedProgress(page);
    await page.locator(`[data-dir=${direction}]`).click();
    const after = await storedProgress(page);
    if (after.run!.moves > before.run!.moves) return direction;
  }
  throw new Error('Expected a legal first endless move');
}

async function playFirstLegalMove(page: Page): Promise<string> {
  for (const direction of ['left', 'right', 'up', 'down']) {
    const before = await storedProgress(page);
    await page.locator(`[data-dir=${direction}]`).click();
    const after = await storedProgress(page);
    if (after.run!.moves > before.run!.moves) return direction;
  }
  throw new Error('Expected a legal move');
}

function expectCheckpoint(progress: ProgressFixture) {
  expect(typeof progress.kernel).toBe('string');
  expect(() => JSON.parse(progress.kernel!)).not.toThrow();
}

test('imports a version-1 save without a kernel checkpoint and preserves progress and audio', async ({
  page,
}) => {
  const run = newGame(puzzles[0] as Puzzle, 'campaign', 7462, 1);
  const firstMove = ['up', 'right', 'down', 'left'].find((direction) =>
    slide(run, direction as 'up' | 'right' | 'down' | 'left'),
  );
  expect(firstMove).toBeTruthy();
  const expected = legacyProgress(run);

  await installStorage(page, expected);
  await page.goto('/');
  await expect(page.getByTestId('continue')).toBeVisible();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await playFirstLegalMove(page);

  const restored = await storedProgress(page);
  expect(restored.run).toMatchObject({
    moves: expected.run!.moves + 1,
    phase: expected.run!.phase + 1,
    history: expect.any(Array),
  });
  expect(restored.run!.history).toEqual(expect.arrayContaining(expected.run!.history));
  expect(restored).toMatchObject({
    stars: expected.stars,
    best: expected.best,
    played: expected.played,
    hints: expected.hints,
    undos: expected.undos,
    tutorial: true,
    difficulty: 1,
    daily: expected.daily,
  });
  expectCheckpoint(restored);

  await page.getByTestId('pause').click();
  await page.getByTestId('settings').click();
  await expect(page.getByTestId('music')).not.toBeChecked();
  await expect(page.getByTestId('sfx')).toBeChecked();
  await expect(page.getByTestId('reducedMotion')).toBeChecked();
});

test('falls back to a valid legacy run when its optional kernel checkpoint is corrupt', async ({ page }) => {
  const run = newGame(puzzles[1] as Puzzle, 'campaign', 991, 0);
  const expected = legacyProgress(run, '{this is not a checkpoint');
  await installStorage(page, expected);

  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await playFirstLegalMove(page);

  const restored = await storedProgress(page);
  expect(restored.run).toMatchObject({
    moves: 1,
    puzzle: { id: expected.run!.puzzle.id },
  });
  expect(restored.stars).toEqual(expected.stars);
  expect(restored.daily).toEqual(expected.daily);
  expectCheckpoint(restored);
  expect(errors).toEqual([]);
});

test('an endless checkpoint rewinds and reapplies the same seeded transition after reload', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-action=endless]').click();
  await expect(page.getByTestId('game-board')).toBeVisible();

  const direction = await playFirstLegalEndlessMove(page);
  const afterFirstMove = await storedProgress(page);
  expect(afterFirstMove.run).toMatchObject({ mode: 'endless', moves: 1 });

  await page.reload();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await page.locator('[data-action=undo]').click();
  const rewound = await storedProgress(page);
  expect(rewound.run!.moves).toBe(0);

  await page.locator(`[data-dir=${direction}]`).click();
  const replayed = await storedProgress(page);
  expect(replayed.run).toMatchObject({
    board: afterFirstMove.run!.board,
    next: afterFirstMove.run!.next,
    seed: afterFirstMove.run!.seed,
    moves: afterFirstMove.run!.moves,
    score: afterFirstMove.run!.score,
  });
  expectCheckpoint(replayed);
});

test('the hint worker completes through the host and persists its progress checkpoint', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await expect(page.getByTestId('game-board')).toBeVisible();

  const before = (await storedProgress(page)).run;
  await page.locator('[data-action=hint]').click();
  await expect.poll(async () => (await storedProgress(page)).hints).toBe(1);
  await expect(page.locator('.hint-line')).toContainText('Try');
  await expect(page.locator('.direction-pad .hinted')).toHaveCount(1);
  expect((await storedProgress(page)).run).toEqual(before);
  expectCheckpoint(await storedProgress(page));
});
