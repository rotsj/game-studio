import { describe, expect, it } from 'vitest';
import { SECTORS, TOOLS, layoutFingerprint } from '../src/content';
import {
  aim,
  angleSearch,
  comboMultiplier,
  createGame,
  launch,
  nextSector,
  policy,
  rebuild,
  recall,
  selectTool,
  step,
  upgrade,
  validGame,
  type BlockState,
  type GameState,
} from '../src/game';

const block = (
  id: string,
  x: number,
  y: number,
  kind: BlockState['kind'],
  hp: number,
  extra: Partial<BlockState> = {},
): BlockState => ({ id, x, y, kind, hp, crystal: 1, alive: true, slow: 0, hits: 0, ...extra });
const rig = (blocks: BlockState[], tool: GameState['tool'] = 'drill') => {
  const game = createGame(7);
  game.blocks = blocks;
  game.spec = { ...game.spec, blocks, target: 0, volley: 3 };
  game.volley = 3;
  game.volleyMax = 3;
  game.tool = tool;
  if (tool !== 'drill') game.owned.push(tool);
  rebuild(game);
  return game;
};
const fireUp = (game: GameState, frames = 90) => {
  const shot = aim(game, 210, 300);
  expect(launch(game, shot.angle, shot.power)).toBe(true);
  step(game, frames);
};

describe('campaign content', () => {
  it('ships 8 planets, 64 distinct physical layouts, all six advanced behaviors, and 12 tools', () => {
    expect(SECTORS).toHaveLength(64);
    expect(new Set(SECTORS.map(layoutFingerprint)).size).toBe(64);
    expect(TOOLS).toHaveLength(12);
    for (const kind of ['armor', 'anchor', 'glass', 'splitter', 'volatile', 'gravity'])
      expect(SECTORS.some((s) => s.blocks.some((b) => b.kind === kind))).toBe(true);
  });
  it('does not award unearned inventory and rejects malformed saves', () => {
    const game = createGame();
    expect(selectTool(game, 'comet')).toBe(false);
    expect(validGame(JSON.parse(JSON.stringify(game)))).toBe(true);
    expect(validGame({ ...game, blocks: Array(161).fill(game.blocks[0]) })).toBe(false);
    expect(validGame({ ...game, tool: 'missing-rig' })).toBe(false);
    const missingRank = structuredClone(game);
    delete (missingRank.upgrades as Partial<GameState['upgrades']>).drill;
    expect(validGame(missingRank)).toBe(false);
  });
  it('hydrates legacy v1 saves with the excavation depth fields', () => {
    const legacy = createGame();
    delete (legacy as Partial<GameState>).combo;
    delete (legacy as Partial<GameState>).bestCombo;
    delete (legacy as Partial<GameState>).lastGain;
    delete (legacy as Partial<GameState>).stageBonus;
    delete (legacy as Partial<GameState>).overdrive;
    delete (legacy as Partial<GameState>).stageModifier;
    expect(validGame(legacy)).toBe(true);
    rebuild(legacy);
    expect(legacy.combo).toBe(0);
    expect(legacy.stageModifier).toBe('quiet');
  });
  it('has a legal physical route to every sector core, while a center-only shot loses an advanced sector', () => {
    for (let sector = 0; sector < 64; sector++) {
      const played = angleSearch(createGame(19, 'campaign', sector), 5000);
      expect(
        played.status,
        `sector ${sector}: ${JSON.stringify(played.blocks.find((b) => b.core))}`,
      ).toBe('won');
    }
    const centerOnly = createGame(19, 'campaign', 63);
    for (let volley = 0; volley < centerOnly.volleyMax && centerOnly.status === 'aim'; volley++) {
      const shot = aim(centerOnly, 210, 250);
      launch(centerOnly, shot.angle, shot.power);
      for (let settle = 0; settle < 8 && centerOnly.status === 'flight'; settle++)
        step(centerOnly, 1200);
    }
    expect(centerOnly.status).toBe('lost');
  }, 90000);
  it('keeps authored lower shelves supported after a real first-row break', () => {
    const game = createGame(19, 'campaign', 0);
    const lowerNonCore = () => game.blocks.filter((b) => b.alive && b.y >= 125 && !b.core).length;
    const before = lowerNonCore();
    const shot = aim(game, 210, 100);
    expect(launch(game, shot.angle, shot.power)).toBe(true);
    for (let i = 0; i < 8 && game.status === 'flight'; i++) step(game, 120);
    expect(game.destroyed).toBeGreaterThan(0);
    expect(lowerNonCore()).toBeGreaterThan(0);
    expect(lowerNonCore()).toBeLessThanOrEqual(before);
  });
  it('rebuilds the Matter world when a physically won sector advances', () => {
    const game = angleSearch(createGame(19, 'campaign', 0), 5000);
    expect(game.status).toBe('won');
    expect(nextSector(game)).toBe(true);
    expect(angleSearch(game, 5000).status).toBe('won');
  });
  it('reports physical planner depth', () => {
    const solved = Array.from({ length: 64 }, (_, sector) =>
      angleSearch(createGame(19, 'campaign', sector), 5000),
    );
    const direct = Array.from({ length: 64 }, (_, sector) =>
      policy(createGame(19, 'campaign', sector), 5000),
    );
    const late = solved.slice(16);
    const shots = late.map((g) => g.shots).sort((a, b) => a - b),
      destroyed = late.map((g) => g.destroyed).sort((a, b) => a - b);
    const metric = {
      plannerWins: solved.filter((g) => g.status === 'won').length,
      directLateFails: direct.slice(16).filter((g) => g.status !== 'won').length,
      lateShots: { min: shots[0], median: shots[Math.floor(shots.length / 2)], max: shots.at(-1) },
      lateDestroyed: {
        min: destroyed[0],
        median: destroyed[Math.floor(destroyed.length / 2)],
        max: destroyed.at(-1),
      },
    };
    console.log('COREBOUND_METRICS', JSON.stringify(metric));
    expect(metric.plannerWins).toBe(64);
    // Supported shelves remove the old automatic collapse shortcut while
    // retaining a substantial failure rate for straight-line late play.
    expect(metric.directLateFails).toBeGreaterThanOrEqual(20);
    expect(metric.lateShots.median).toBeGreaterThanOrEqual(3);
    expect(metric.lateDestroyed.median).toBeGreaterThanOrEqual(8);
    expect(metric.directLateFails).toBeGreaterThanOrEqual(20);
    expect(metric.lateShots.median).toBeGreaterThanOrEqual(3);
    expect(metric.lateDestroyed.median).toBeGreaterThanOrEqual(8);
  }, 120000);
});

describe('Matter collision excavation', () => {
  it('makes overdrive an explicit two-volley wager with stronger physical cores', () => {
    const normal = rig([block('ore', 210, 420, 'ore', 9)]);
    const risky = rig([block('ore', 210, 420, 'ore', 9)]);
    const shot = aim(normal, 210, 300);
    expect(launch(normal, shot.angle, shot.power)).toBe(true);
    expect(launch(risky, shot.angle, shot.power, true)).toBe(true);
    expect(normal.volley).toBe(2);
    expect(risky.volley).toBe(1);
    expect(risky.overdrive).toBe(true);
    expect(risky.balls[0].damage).toBe(normal.balls[0].damage + 2);
  });
  it('doubles ore earned from an overdrive collision and resets the chain for the next volley', () => {
    const normal = rig([block('ore', 210, 420, 'ore', 1)]);
    const risky = rig([block('ore', 210, 420, 'ore', 1)]);
    const shot = aim(normal, 210, 300);
    launch(normal, shot.angle, shot.power);
    launch(risky, shot.angle, shot.power, true);
    step(normal, 90);
    step(risky, 90);
    expect(normal.crystals).toBe(1);
    expect(risky.crystals).toBe(2);
    expect(risky.combo).toBe(1);
    risky.status = 'aim';
    risky.volley = 1;
    expect(launch(risky, shot.angle, shot.power)).toBe(true);
    expect(risky.combo).toBe(0);
    expect(risky.overdrive).toBe(false);
  });
  it('uses the same published combo multiplier for reward milestones', () => {
    expect(comboMultiplier(1)).toBe(1);
    expect(comboMultiplier(3)).toBe(1);
    expect(comboMultiplier(4)).toBe(1.25);
    expect(comboMultiplier(7)).toBe(1.5);
  });
  it('awards the spare-volley stage bonus only once on a clear', () => {
    const game = rig([block('core', 210, 420, 'ore', 1, { core: true })]);
    const shot = aim(game, 210, 300);
    launch(game, shot.angle, shot.power);
    step(game, 90);
    expect(game.status).toBe('won');
    expect(game.stageBonus).toBe(2);
    const bank = game.bank;
    step(game, 90);
    expect(game.bank).toBe(bank);
  });
  it.each(TOOLS.map((t) => [t.id] as const))(
    'rank upgrades change the physical hit for %s',
    (id) => {
      const baseline = rig([block('target', 210, 570, 'ore', 12)], id);
      baseline.owned.push(id);
      selectTool(baseline, id);
      fireUp(baseline, 36);
      const ranked = rig([block('target', 210, 570, 'ore', 12)], id);
      ranked.owned.push(id);
      ranked.bank = 99;
      selectTool(ranked, id);
      expect(upgrade(ranked, id)).toBe(true);
      expect(upgrade(ranked, id)).toBe(true);
      expect(upgrade(ranked, id)).toBe(true);
      fireUp(ranked, 36);
      if (id === 'scatter') expect(baseline.balls.length).toBe(2);
      else expect(ranked.blocks[0].hp).toBeLessThan(baseline.blocks[0].hp);
    },
  );
  it('only damages a block after a launched Matter body reaches it', () => {
    const game = rig([block('ore', 210, 420, 'ore', 3)]);
    step(game, 40);
    expect(game.blocks[0].hp).toBe(3);
    fireUp(game);
    expect(game.blocks[0].alive).toBe(false);
    expect(game.destroyed).toBe(1);
  });
  it('makes armor resist while glass shatters on the same physical lane', () => {
    const armor = rig([block('armor', 210, 420, 'armor', 5)]);
    fireUp(armor);
    const glass = rig([block('glass', 210, 420, 'glass', 1)]);
    fireUp(glass);
    expect(armor.blocks[0].alive).toBe(true);
    expect(glass.blocks[0].alive).toBe(false);
  });
  it('uses anchor support, volatile chains, and splitters as distinct physical outcomes', () => {
    const anchored = rig([block('cap', 210, 110, 'anchor', 7), block('shelf', 210, 150, 'ore', 9)]);
    fireUp(anchored);
    expect(anchored.blocks.find((b) => b.id === 'shelf')?.alive).toBe(true);
    const volatile = rig([
      block('charge', 210, 420, 'volatile', 1),
      block('nearby', 245, 420, 'ore', 2),
    ]);
    fireUp(volatile);
    expect(volatile.blocks.find((b) => b.id === 'nearby')?.alive).toBe(false);
    const splitter = rig([block('split', 210, 420, 'splitter', 1)]);
    fireUp(splitter);
    expect(splitter.blocks.filter((b) => b.id.startsWith('splits')).length).toBe(2);
  });
  it('gravity bends an actually launched body and Rime suppresses its knot briefly', () => {
    const gravity = rig([block('knot', 260, 500, 'gravity', 9)]);
    const shot = aim(gravity, 210, 250);
    launch(gravity, shot.angle, shot.power);
    step(gravity, 20);
    const plainVx = gravity.balls[0].vx;
    const rime = rig([block('knot', 210, 420, 'gravity', 9)], 'rime');
    fireUp(rime, 40);
    expect(Math.abs(plainVx)).toBeGreaterThan(0.05);
    expect(rime.blocks[0].slow).toBeGreaterThan(0);
  });
  it('recall is limited to the Tether tool and returns a real in-flight core', () => {
    const normal = rig([block('far', 40, 100, 'ore', 9)]);
    fireUp(normal, 2);
    expect(recall(normal)).toBe(false);
    const tether = rig([block('far', 40, 100, 'ore', 9)], 'tether');
    fireUp(tether, 2);
    expect(recall(tether)).toBe(true);
    expect(tether.status).toBe('aim');
  });
  it('Scatter and Comet alter real launched Matter balls, not a score shortcut', () => {
    const scatter = rig([block('far', 40, 100, 'ore', 9)], 'scatter');
    fireUp(scatter, 2);
    expect(scatter.balls).toHaveLength(2);
    expect(scatter.balls.every((b) => b.radius === 8)).toBe(true);
    const comet = rig([block('far', 40, 100, 'ore', 9)], 'comet');
    comet.volley = 1;
    fireUp(comet, 2);
    expect(comet.balls[0].radius).toBe(12);
    expect(comet.balls[0].damage).toBe(3);
  });
  it('Phase consumes its armor bypass on the first real armor collision', () => {
    const phase = rig([block('armor', 210, 420, 'armor', 8)], 'phase');
    fireUp(phase, 40);
    expect(phase.balls[0].phase).toBe(false);
    const plain = rig([block('armor', 210, 420, 'armor', 8)]);
    fireUp(plain, 40);
    expect(phase.blocks[0].hp).toBeLessThan(plain.blocks[0].hp);
  });
  it('Recycler awards one extra crystal only after an actual destruction', () => {
    const plain = rig([block('ore', 210, 420, 'ore', 1)]);
    fireUp(plain);
    const recycler = rig([block('ore', 210, 420, 'ore', 1)], 'recycler');
    fireUp(recycler);
    expect(plain.crystals).toBe(1);
    expect(recycler.crystals).toBe(2);
  });
  it('Fuse expands a volatile chain from 76 to 115 physical units', () => {
    const make = (tool: GameState['tool']) =>
      rig(
        [block('charge', 210, 420, 'volatile', 1), block('outside-base', 300, 420, 'anchor', 2)],
        tool,
      );
    const plain = make('drill');
    fireUp(plain);
    const fused = make('fuse');
    fireUp(fused);
    expect(plain.blocks[1].alive).toBe(true);
    expect(fused.blocks[1].alive).toBe(false);
  });
  it('Magnet changes an in-flight core trajectory toward off-axis ore', () => {
    const plain = rig([block('ore', 285, 520, 'ore', 9)]);
    const magnetic = rig([block('ore', 285, 520, 'ore', 9)], 'magnet');
    for (const game of [plain, magnetic]) {
      const shot = aim(game, 210, 300);
      launch(game, shot.angle, shot.power);
      step(game, 15);
    }
    expect(magnetic.balls[0].vx).toBeGreaterThan(plain.balls[0].vx);
  });
  it('Prism damages nearby glass after a real wall ricochet, not on launch', () => {
    const plain = rig([block('glass', 70, 414, 'glass', 3)]);
    const prism = rig([block('glass', 70, 414, 'glass', 3)], 'prism');
    for (const game of [plain, prism]) {
      const shot = aim(game, 15, 420);
      launch(game, shot.angle, shot.power);
      step(game, 45);
    }
    expect(prism.blocks[0].hp).toBeLessThan(plain.blocks[0].hp);
  });
  it('Echo adds one damage on every third actual Matter block contact', () => {
    const plain = rig([block('ore', 210, 420, 'ore', 15)]);
    const echo = rig([block('ore', 210, 420, 'ore', 15)], 'echo');
    for (const game of [plain, echo])
      for (let n = 0; n < 3; n++) {
        fireUp(game, 40);
        while (game.status === 'flight') step(game, 180);
      }
    expect(echo.echoCount).toBeGreaterThanOrEqual(3);
    expect(echo.blocks[0].hp).toBe(plain.blocks[0].hp - 1);
  });
});

describe('earned campaign progress', () => {
  it('opens sectors only after physical victories and keeps the atlas across advances', () => {
    const g = createGame(19);
    expect(g.unlocked).toBe(0);
    expect(nextSector(g)).toBe(false);
    expect(g.unlocked).toBe(0);
    for (let sector = 0; sector < 64; sector++) {
      expect(g.sector).toBe(sector);
      expect(angleSearch(g, 5000).status).toBe('won');
      expect(g.unlocked).toBe(Math.min(63, sector + 1));
      expect(g.bestShots[sector]).toBeGreaterThan(0);
      if (sector < 63) expect(nextSector(g)).toBe(true);
    }
    expect(g.bestShots.filter(Boolean)).toHaveLength(64);
    expect(nextSector(g)).toBe(false);
  }, 60000);
  it('daily and endless victories do not grant campaign unlocks', () => {
    for (const mode of ['daily', 'endless'] as const) {
      const g = createGame(20261130, mode);
      angleSearch(g, 5000);
      expect(g.unlocked).toBe(0);
      expect(g.bestShots.filter(Boolean)).toHaveLength(0);
    }
  });
});
