import { test, expect, type Page } from '@playwright/test';
import {
  angleSearch,
  createGame,
  launch,
  nextAngle,
  nextSector,
  rebuild,
  step,
  type GameState,
} from '../src/game';

type State = GameState;
const state = (page: Page) =>
  page.evaluate(() => (window as unknown as { __coreboundState: () => State }).__coreboundState());
const saveKey = 'corebound-save-v1';

/** Builds unlock history exclusively through real physics wins; it never grants bank, tools, or flags. */
const historyCache = new Map<number, GameState>([[0, createGame(19, 'campaign', 0)]]);
function legalHistory(toSector: number) {
  for (let sector = 1; sector <= toSector; sector++) {
    if (historyCache.has(sector)) continue;
    const game = structuredClone(historyCache.get(sector - 1)!);
    rebuild(game);
    expect(angleSearch(game, 5000).status).toBe('won');
    expect(nextSector(game)).toBe(true);
    historyCache.set(sector, structuredClone(game));
  }
  return structuredClone(historyCache.get(toSector)!);
}

async function installHistory(page: Page, sector: number) {
  const game = legalHistory(sector);
  await page.goto('/');
  await page.evaluate(
    ({ key, game }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          seen: true,
          game,
          screen: 'menu',
          settings: { music: false, sfx: false, reducedMotion: false },
        }),
      );
    },
    { key: saveKey, game },
  );
  await page.reload();
}

async function dragAngle(page: Page, angle: number) {
  const box = await page.getByTestId('game-board').boundingBox();
  if (!box) throw Error('game board is not visible');
  const startX = box.x + (210 / 420) * box.width;
  const startY = box.y + (648 / 700) * box.height;
  // Find an actual CSS pixel that delivers the planner's full-power angle.
  // WebKit rounds mouse coordinates; steep shots fit on the forward lane and
  // shallow shots use the existing 8x captured pullback below the muzzle.
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  let best: { x: number; y: number; error: number } | undefined;
  for (const [first, last, direction] of [
    [416, 690, 1],
    [52, 210, -1],
  ]) {
    for (let distance = first; distance <= last; distance++) {
      const px = Math.round(box.x + ((210 + direction * cos * distance) * box.width) / 420);
      const py = Math.round(box.y + ((648 + direction * sin * distance) * box.height) / 700);
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          const x = px + dx,
            y = py + dy;
          const localX = ((x - box.x) * 420) / box.width,
            localY = ((y - box.y) * 700) / box.height;
          if (localX < 1 || localX >= 419 || localY < 1 || localY >= 699) continue;
          const scale = localY > 656 ? -8 : 1;
          const vx = (localX - 210) * scale,
            vy = (localY - 648) * scale;
          if (vy >= -8 || Math.hypot(vx, vy) < 416) continue;
          const error = Math.abs(Math.atan2(vy, vx) - angle);
          if (!best || error < best.error) best = { x, y, error };
        }
    }
  }
  if (!best) throw Error('No full-power release pixel on the board');
  const endX = best.x,
    endY = best.y;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(endX, endY);
  await page.mouse.up();
}

async function settle(page: Page) {
  await page.waitForFunction(
    () => {
      const game = (window as unknown as { __coreboundState: () => State }).__coreboundState();
      return game.status !== 'flight';
    },
    { timeout: 12_000 },
  );
}

async function plannerWinByCanvas(page: Page) {
  for (let guard = 0; guard < 12; guard++) {
    const browserGame = await state(page);
    if (browserGame.status === 'won' || browserGame.status === 'lost') return browserGame;
    expect(browserGame.status).toBe('aim');
    const model = structuredClone(browserGame);
    rebuild(model);
    const choice = nextAngle(model);
    expect(choice, 'angleSearch must produce a legal canvas release').toBeTruthy();
    await dragAngle(page, choice!.angle);
    await settle(page);
  }
  throw Error('planner exceeded the sector shot budget');
}

function repeatReleaseLoss(game: GameState) {
  for (let index = 0; index < 31; index++) {
    const trial = structuredClone(game);
    rebuild(trial);
    const angle = -Math.PI * 0.94 + (Math.PI * 0.88 * index) / 30;
    while (trial.status === 'aim' || trial.status === 'flight') {
      if (trial.status === 'aim') launch(trial, angle, 13);
      else step(trial, 24);
    }
    if (trial.status === 'lost') return angle;
  }
  return undefined;
}

test('actual canvas planner routes win exact early, middle, and late sectors and persist victories', async ({
  page,
}) => {
  test.setTimeout(180000);
  for (const sector of [0, 25, 63]) {
    await installHistory(page, sector);
    await page.getByTestId('map').click();
    const pick = page.getByTestId(`sector-${sector}`);
    await expect(
      pick,
      `sector ${sector} must be unlocked by model-derived prehistory`,
    ).toBeEnabled();
    await pick.click();
    expect((await state(page)).sector).toBe(sector);
    const result = await plannerWinByCanvas(page);
    expect(result.sector).toBe(sector);
    expect(result.status).toBe('won');
    await expect(page.getByTestId('next-sector')).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate((key) => {
          const raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw).game.status : undefined;
        }, saveKey),
      )
      .toBe('won');
  }
});

test('no release and a model-selected bad canvas angle do not create a victory', async ({
  page,
}) => {
  test.setTimeout(180000);
  await installHistory(page, 63);
  await page.getByTestId('map').click();
  await page.getByTestId('sector-63').click();
  await page.waitForTimeout(250);
  expect((await state(page)).status).toBe('aim');
  const badAngle = repeatReleaseLoss(structuredClone(await state(page)));
  expect(badAngle, 'at least one repeated legal release must be a model loss').toBeDefined();
  const volleys = (await state(page)).volley;
  for (let volley = 0; volley < volleys; volley++) {
    const current = await state(page);
    if (current.status !== 'aim') break;
    // This modeled losing angle is expressed through the real canvas drag, never a state edit.
    await dragAngle(page, badAngle!);
    await settle(page);
  }
  const result = await state(page);
  expect(result.sector).toBe(63);
  expect(result.status).toBe('lost');
  await expect(page.getByText('PRESSURE CLOSED')).toBeVisible();
});

test('the atlas cannot unlock a sector by repeatedly reopening it', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('map').click();
  await expect(page.getByTestId('sector-0')).toBeEnabled();
  await expect(page.getByTestId('sector-1')).toBeDisabled();
  await page.getByTestId('back').click();
  await page.getByTestId('map').click();
  await expect(page.getByTestId('sector-1')).toBeDisabled();
});
test('pausing a flying volley freezes physics and pointer cancellation spends no shot', async ({
  page,
}) => {
  await installHistory(page, 0);
  await page.getByTestId('continue').click();
  const box = await page.getByTestId('game-board').boundingBox();
  const before = await state(page);
  await page.getByTestId('game-board').dispatchEvent('pointerdown', {
    pointerId: 2,
    clientX: box!.x + box!.width / 2,
    clientY: box!.y + box!.height * 0.85,
  });
  await page.getByTestId('game-board').dispatchEvent('pointercancel', { pointerId: 2 });
  expect((await state(page)).shots).toBe(before.shots);
  await dragAngle(page, -Math.PI * 0.3);
  await page.getByTestId('pause').click();
  const paused = await state(page);
  await page.waitForTimeout(180);
  expect((await state(page)).ticks).toBe(paused.ticks);
  await page.getByTestId('resume').click();
  await settle(page);
  expect((await state(page)).ticks).toBeGreaterThan(paused.ticks);
});
test('daily shaft selection repeats across restarts on the same UTC date', async ({ page }) => {
  await installHistory(page, 0);
  await page.getByTestId('daily').click();
  const first = await state(page);
  await page.getByTestId('pause').click();
  await page.getByTestId('restart').click();
  const second = await state(page);
  expect(first.mode).toBe('daily');
  expect(second.seed).toBe(first.seed);
  expect(second.blocks).toEqual(first.blocks);
});
