import { expect, test, type Locator, type Page } from '@playwright/test';
import games from '../../games.json' with { type: 'json' };

type Check = {
  board: string;
  opening: string[];
  action: string;
  changed: string;
  attribute?: string;
  canvas?: true;
  drag?: true;
  savedVolley?: true;
  dragStart?: { x: number; y: number };
  dragEnd?: { x: number; y: number };
};

// A per-game contract: reach the actual board and make that game's first real move.
const checks: Record<string, Check> = {
  '01-tideglass': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-action="release"]',
    changed: '.feedback',
  },
  '02-kilnkeeper': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]', '[data-testid="tutorial-start"]'],
    action: '.actions button',
    changed: '.stocks',
  },
  '03-rookwake': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-action="wait"]',
    changed: '#turn',
  },
  '04-bramble-atlas': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-card]',
    changed: '.deck-status',
  },
  '05-countercurrent': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-action="port"]',
    changed: '#speed',
  },
  '06-bellwether': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]', '[data-try]', '[data-testid="tutorial-start"]'],
    action: '[data-pad="0"]',
    changed: '#grade',
  },
  '07-mothline': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
      '[data-slot="0"]',
      '[data-lamp="amber"]',
    ],
    action: '[data-action="wave"]',
    changed: '#moth-count',
  },
  '08-cairnfall': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-action="drop"]',
    changed: '#supply',
  },
  '09-the-ninth-seal': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]', '[data-testid="tutorial-start"]'],
    action: '.clue:not(.found)',
    changed: '.clues',
  },
  '10-foldgarden': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-action="turn"]',
    changed: '.selected-terrace',
  },
  '11-redline-descent': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-action="shoot"]',
    changed: '.readout',
  },
  '12-ashen-expedition': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-class="vanguard"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-dir="up"]',
    changed: '[data-testid="game-board"]',
    attribute: 'aria-label',
  },
  '13-lucky-factory': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
      '[data-draft]',
    ],
    action: '[data-testid="spin"]',
    changed: '.dispatch',
  },
  '14-crown-and-consequence': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-choice="left"]',
    changed: '.powers',
  },
  '15-corebound': {
    board: '[data-testid="game-board"]',
    opening: ['[data-action="new"]', '[data-try="angle"]', '[data-testid="tutorial-start"]'],
    action: '[data-testid="game-board"]',
    changed: '[data-testid="game-board"]',
    drag: true,
    savedVolley: true,
    dragStart: { x: 0.5, y: 0.925 },
    dragEnd: { x: 0.35, y: 0.45 },
  },
  '16-tint-tactics': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-dir="up"]',
    changed: '.meters',
  },
  '17-sunward-city': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-testid="city-canvas"]',
    changed: '#dashboard',
    drag: true,
  },
  '18-clockwork-house': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-input="right"]',
    changed: '.room-status',
  },
  '19-wordweft': {
    board: '.puzzle-grid',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-letter]',
    changed: '.hint-row',
  },
  '20-dreadkeep': {
    board: '#keep-view canvas',
    opening: [
      '[data-testid="new-game"]',
      '[data-action-lesson="true"]',
      '[data-action-lesson="true"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-testid="release"]',
    changed: '#phase-controls',
  },
  '21-ricochet-radio': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="practice"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-action="plunger"]',
    changed: '#table',
    canvas: true,
  },
  '22-brine-and-brass': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-testid="practice"]',
      '[data-testid="lesson-next"]',
      '[data-testid="practice"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-testid="reel"]',
    changed: '#depth',
  },
  '23-vellum-oath': {
    board: '[data-testid="game-board"]',
    opening: [
      '[data-testid="new-game"]',
      '[data-testid="practice"]',
      '[data-action="lesson"]',
      '[data-testid="practice"]',
      '[data-action="lesson"]',
      '[data-testid="practice"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '.hand button',
    changed: '.writing-desk',
  },
  '24-switchback-links': {
    board: '[data-testid="course"]',
    opening: ['[data-a="new"]', '[data-a="practice"]'],
    action: '[data-testid="course"]',
    changed: '.hud',
    drag: true,
    dragStart: { x: 52 / 320, y: 374 / 430 },
    dragEnd: { x: 0.3, y: 0.45 },
  },
  '25-velvet-vault': {
    board: '.board',
    opening: [
      '[data-action="learn"]',
      '[data-lesson="lock"]',
      '[data-lesson="roll"]',
      '[data-action="start"]',
    ],
    action: '[data-lock="0"]',
    changed: '.die',
  },
  '26-ember-choir': {
    board: '.board',
    opening: [
      '[data-a="new"]',
      '[data-lesson="0"]',
      '[data-lesson="1"]',
      '[data-lesson="2"]',
      '[data-a="start"]',
    ],
    action: '[data-cell]:not([disabled])',
    changed: '[data-cell]:not([disabled])',
    attribute: 'class',
  },
  '27-junction-bloom': {
    board: '.rail',
    opening: [
      '[data-a="new"]',
      '[data-a="practice-dispatch"]',
      '[data-a="practice-toggle"]',
      '[data-a="start"]',
    ],
    action: '[data-a="dispatch"]',
    changed: '.traffic',
  },
  '28-saffron-shift': {
    board: '.stations',
    opening: ['[data-a="new"]'],
    action: '[data-kitchen]:not([disabled])',
    changed: '.hud',
  },
};

async function press(page: Page, selector: string) {
  if (selector === '[data-try]') {
    for (const control of await page.locator(selector).all()) {
      if (await control.isVisible()) await control.click();
    }
    return;
  }
  const control = page.locator(selector).first();
  await expect(control, `expected ${selector} to be visible`).toBeVisible();
  await expect(control, `expected ${selector} to be enabled`).toBeEnabled();
  await control.click();
}

async function makeMove(page: Page, check: Check, action: Locator) {
  if (!check.drag) return action.click();
  const box = await action.boundingBox();
  if (!box) throw new Error(`No bounds for playable board ${check.action}`);
  const start = check.dragStart ?? { x: 0.5, y: 0.8 };
  const end = check.dragEnd ?? { x: 0.35, y: 0.45 };
  await page.mouse.move(box.x + box.width * start.x, box.y + box.height * start.y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * end.x, box.y + box.height * end.y, { steps: 6 });
  await page.mouse.up();
}

for (const game of games) {
  test(`${game.slug}: opens play and accepts its first player action`, async ({ page }) => {
    test.setTimeout(60000);
    const check = checks[game.slug];
    if (!check) throw new Error(`No startup contract for ${game.slug}`);
    const errors: string[] = [];
    const warnings: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'warning' && /webgl|canvas|graphics|renderer/i.test(message.text()))
        warnings.push(message.text());
    });
    await page.goto(`/games/${game.slug.slice(3)}/`);
    // The aggregate adds its library/update controls asynchronously.  Wait for
    // that menu shell to settle before clicking a game's initial control.
    await expect(page.getByRole('link', { name: 'Back to the Small Worlds game library' })).toBeVisible();
    await page.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    for (const selector of check.opening) await press(page, selector);
    await expect(page.locator(check.board), `${game.slug} board`).toBeVisible();
    const changed = page.locator(check.changed).first();
    await expect(changed, `${game.slug} observable game state`).toBeVisible();
    const state = () =>
      check.savedVolley
        ? page.evaluate(
            () => JSON.parse(localStorage.getItem('corebound-save-v1') ?? '{}').game?.volley,
          )
        : check.canvas
          ? changed.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())
          : check.attribute
            ? changed.getAttribute(check.attribute)
            : changed.innerText();
    const before = await state();
    const action = page.locator(check.action).first();
    await expect(action, `${game.slug} first gameplay action`).toBeVisible();
    await expect(action, `${game.slug} first gameplay action`).toBeEnabled();
    await makeMove(page, check, action);
    if (check.savedVolley) await press(page, '[data-action="pause"]');
    await expect
      .poll(state, { message: `${game.slug} action did not change game state` })
      .not.toBe(before);
    await expect(page.locator('[role="alert"], .error, .fatal')).toHaveCount(0);
    await expect(
      page.getByText(/graphics.*(?:could not|unavailable)|could not start|renderer.*failed/i),
    ).toHaveCount(0);
    expect(errors, `page errors in ${game.slug}`).toEqual([]);
    expect(warnings, `graphics warnings in ${game.slug}`).toEqual([]);
  });
}
