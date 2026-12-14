import type { Locator, Page } from '@playwright/test';
import { expect, test } from './browser';
import games from '../../games.json' with { type: 'json' };
import { SCENARIOS } from '../../games/17-sunward-city/src/city';

type Check = {
  board: string;
  opening: string[];
  action: string;
  changed: string;
  attribute?: string;
  storageKey?: string;
  storagePath?: string;
  state?: (page: Page) => Promise<unknown>;
  move?: (page: Page, action: Locator) => Promise<void>;
  drag?: true;
  dragStart?: { x: number; y: number };
  dragEnd?: { x: number; y: number };
};

// A per-game contract: reach the actual board and make that game's first real move.
const checks: Record<string, Check> = {
  '01-tideglass': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-tile].hinted',
    changed: '[data-testid="game-board"]',
    storageKey: 'tideglass-save',
    storagePath: 'current.used',
  },
  '02-kilnkeeper': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '.pot-tile',
    changed: '[data-testid="game-board"]',
    storageKey: 'kilnkeeper-save',
    storagePath: 'state.turn',
    move: async (page) => {
      await page.getByTestId('pot-0').tap();
      await page.getByTestId('pot-1').tap();
      await page.getByTestId('fire').tap();
    },
  },
  '03-rookwake': {
    board: '[data-testid="game-board"]',
    opening: [],
    action: '.hint-target',
    changed: '[data-testid="moves"]',
  },
  '04-bramble-atlas': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-card]',
    changed: '.deck-status',
    storageKey: 'bramble-atlas-profile',
    storagePath: 'run.hand',
    // The card continuously beckons; use a real touch at its visible center.
    move: async (page, action) => {
      const box = await action.boundingBox();
      if (!box) throw new Error('No bounds for the first trail card');
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    },
  },
  '05-countercurrent': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '#rudder',
    changed: '#rudder',
    attribute: 'aria-valuenow',
    move: async (page, action) => {
      const box = await action.boundingBox();
      if (!box) throw new Error('No bounds for the rudder');
      await page.touchscreen.tap(box.x + box.width * 0.75, box.y + box.height * 0.5);
    },
  },
  '06-bellwether': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-pad="0"]',
    changed: '#grade',
  },
  '07-mothline': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-lamp="amber"]',
    changed: '[data-testid="game-board"]',
    storageKey: 'mothline-save',
    storagePath: 'garden.lamps',
  },
  '08-cairnfall': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-action="drop"]',
    changed: '#supply',
  },
  '09-the-ninth-seal': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-testid="record-c"]',
    changed: '[data-testid="record-c"]',
    attribute: 'aria-pressed',
  },
  '10-foldgarden': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-terrace].hint-pulse',
    changed: '[data-testid="game-board"]',
    storageKey: 'foldgarden-save',
    storagePath: 'garden.directions',
    move: async (page, action) => {
      const terrace = await action.boundingBox();
      if (!terrace) throw new Error('No bounds for the hinted Foldgarden terrace');
      await page.mouse.click(terrace.x + terrace.width / 2, terrace.y + terrace.height / 2);
      const turn = page.locator('[data-action="turn"]');
      const turnBox = await turn.boundingBox();
      if (!turnBox) throw new Error('No bounds for the Foldgarden turn control');
      await page.mouse.click(turnBox.x + turnBox.width / 2, turnBox.y + turnBox.height / 2);
    },
  },
  '11-redline-descent': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-action="shoot"]',
    changed: '[data-testid="game-board"]',
    storageKey: 'redline-descent-save',
    storagePath: 'run.kills',
  },
  '12-ashen-expedition': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]', '[data-class="vanguard"]'],
    action: '[data-dir]:not([disabled])',
    changed: '[data-testid="game-board"]',
    storageKey: 'ashen-expedition-save',
    storagePath: 'run.turns',
    move: async (page) => {
      const plan = await page.evaluate(() =>
        (
          window as unknown as {
            __ashen: { plan: () => { dx: number; dy: number } };
          }
        ).__ashen.plan(),
      );
      const direction =
        plan.dx === 1 ? 'right' : plan.dx === -1 ? 'left' : plan.dy === 1 ? 'down' : 'up';
      await page.locator(`[data-dir="${direction}"]`).tap();
    },
  },
  '13-lucky-factory': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-draft]',
    changed: '[data-testid="game-board"]',
    storageKey: 'lucky-factory',
    storagePath: 'run.bag',
  },
  '14-crown-and-consequence': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-choice="left"]',
    changed: '[data-testid="game-board"]',
    storageKey: 'crown-and-consequence-save',
    storagePath: 'run.choices',
  },
  '15-corebound': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-testid="game-board"]',
    changed: '[data-testid="game-board"]',
    drag: true,
    storageKey: 'corebound-save-v1',
    storagePath: 'game.shots',
    dragStart: { x: 0.5, y: 0.925 },
    dragEnd: { x: 0.35, y: 0.45 },
  },
  '16-tint-tactics': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-dir="up"]',
    changed: '.meters',
    storageKey: 'tint-tactics-save',
    storagePath: 'run.moves',
  },
  '17-sunward-city': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-testid="city-canvas"]',
    changed: '#dashboard',
    storageKey: 'sunward-city',
    storagePath: 'city.cells',
    move: async (page) => {
      const point = await page.evaluate(
        (index) =>
          (
            window as unknown as { __sunward: { project: (i: number) => { x: number; y: number } } }
          ).__sunward.project(index),
        SCENARIOS[0].entrance,
      );
      await page.touchscreen.tap(point.x, point.y);
    },
  },
  '18-clockwork-house': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-input="right"]',
    changed: '[role="status"]',
    storageKey: 'clockwork-house-save',
    storagePath: 'run.turn',
  },
  '19-wordweft': {
    board: '.puzzle-grid',
    opening: ['[data-testid="new-game"]'],
    action: '.first-letter[data-letter]',
    changed: '.hint-row',
    storageKey: 'wordweft-save',
    storagePath: 'weave.board',
  },
  '20-dreadkeep': {
    board: '#keep-view canvas',
    opening: ['[data-testid="new-game"]'],
    action: '[data-testid="release"]',
    changed: '#phase-controls',
  },
  '21-ricochet-radio': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-action="plunger"]',
    changed: '#table',
    state: (page) =>
      page.evaluate(() => {
        const save = (
          window as unknown as {
            __radio: { state: () => { physics: { balls: { vy: number }[] } } };
          }
        ).__radio.state();
        return save.physics.balls.some((ball) => ball.vy < -1);
      }),
  },
  '22-brine-and-brass': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-testid="game-board"]',
    changed: '#depth',
    storageKey: 'brine-brass-save',
    storagePath: 'run.target',
    drag: true,
    dragStart: { x: 0.5, y: 0.54 },
    dragEnd: { x: 0.62, y: 0.54 },
  },
  '23-vellum-oath': {
    board: '[data-testid="game-board"]',
    opening: ['[data-testid="new-game"]'],
    action: '[data-hand="0"]',
    changed: '.writing-desk',
    storageKey: 'vellum-oath-save',
    storagePath: 'run.laws',
    move: async (page, action) => {
      await action.tap();
      await page.getByTestId('seal').tap();
    },
  },
  '24-switchback-links': {
    board: '[data-testid="course"]',
    opening: ['[data-a="new"]'],
    action: '[data-testid="course"]',
    changed: '.hud',
    storageKey: 'switchback-links-save',
    storagePath: 'active.strokes',
    drag: true,
    dragStart: { x: 52 / 320, y: 374 / 430 },
    dragEnd: { x: 0.3, y: 0.45 },
  },
  '25-velvet-vault': {
    board: '.board',
    opening: ['[data-action="start"]'],
    action: '[data-lock="0"]',
    changed: '.die',
    storageKey: 'velvet-vault-save-v2',
    storagePath: 'locked',
  },
  '26-ember-choir': {
    board: '.board',
    opening: ['[data-a="new"]'],
    action: '.guide-cell[data-cell]:not([disabled])',
    changed: '[data-cell]:not([disabled])',
    attribute: 'class',
    storageKey: 'ember-choir-save',
    storagePath: 'active.path',
  },
  '27-junction-bloom': {
    board: '.rail',
    opening: ['[data-a="new"]'],
    action: '.actions [data-a="dispatch"]',
    changed: '.traffic',
    storageKey: 'junction-bloom-save',
    storagePath: 'active.board.moves',
  },
  '28-saffron-shift': {
    board: '.stations',
    opening: ['[data-a="new"]'],
    action: '.cook-btn[data-kitchen]:not([disabled])',
    changed: '.hud',
    state: (page) =>
      page.evaluate(
        () =>
          (
            window as unknown as { __saffron: { state: () => { practice: { turn: number } } } }
          ).__saffron.state().practice.turn,
      ),
  },
  '29-cyber-eternal-wars': {
    board: '[data-testid="game-board"]',
    opening: ['role=button[name="Campaign"]', 'role=button[name="Deploy"]'],
    action: 'role=button[name=/^end turn$/i]',
    changed: '[data-testid="game-board"]',
    attribute: 'data-turn',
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
  if (check.move) return check.move(page, action);
  if (!check.drag) return action.tap();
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
      const text = message.text();
      // Headless capture can emit this driver performance notice even when
      // rendering succeeds. Keep every other graphics warning actionable.
      const readbackNotice =
        /^\[\.WebGL-[^\]]+\]GL Driver Message \(OpenGL, Performance, [^)]*\): GPU stall due to ReadPixels(?: \(this message will no longer repeat\))?$/.test(
          text,
        );
      if (
        message.type() === 'warning' &&
        /webgl|canvas|graphics|renderer/i.test(text) &&
        !readbackNotice
      )
        warnings.push(text);
    });
    await page.goto(`/games/${game.slug.slice(3)}/`);
    // The aggregate adds its library/update controls asynchronously.  Wait for
    // that menu shell to settle before clicking a game's initial control.
    await expect(
      page.getByRole('link', { name: 'Back to the Small Worlds game library' }),
    ).toBeVisible();
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    for (const selector of check.opening) await press(page, selector);
    await expect(page.locator(check.board), `${game.slug} board`).toBeVisible();
    if (!check.storageKey && !check.state)
      await expect(page.locator(check.changed).first()).toBeVisible();
    const state = () =>
      check.state
        ? check.state(page)
        : check.storageKey
          ? page.evaluate(
              ({ key, field }) => {
                let value = JSON.parse(localStorage.getItem(key) ?? 'null');
                for (const part of field?.split('.') ?? []) value = value?.[part];
                return JSON.stringify(value);
              },
              { key: check.storageKey, field: check.storagePath },
            )
          : check.attribute
            ? page.locator(check.changed).first().getAttribute(check.attribute)
            : page.locator(check.changed).first().innerText();
    const before = await state();
    expect(before, `${game.slug} must expose its initial state`).not.toBeUndefined();
    const action = page.locator(check.action).first();
    await expect(action, `${game.slug} first gameplay action`).toBeVisible();
    await expect(action, `${game.slug} first gameplay action`).toBeEnabled();
    await makeMove(page, check, action);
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
