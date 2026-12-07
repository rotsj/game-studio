import { DeterministicPRNG } from '@nullbound/core';
import { describe, expect, it } from 'vitest';
import { sectorFor } from '../src/content';
import {
  aim,
  createGame,
  launch,
  nextSector,
  restoreWithKernel,
  serializeKernel,
  step,
  validGame,
} from '../src/game';
import {
  buildSupportTopology,
  computeStateChecksum,
  coreboundDefinition,
  createCoreboundHost,
  findUnsupportedBlockIds,
  isBlockSupported,
  type BlockState,
  type CoreboundAction,
} from '../src/sim/kernel';

const makeBlock = (
  id: string,
  x: number,
  y: number,
  kind: BlockState['kind'],
  extra: Partial<BlockState> = {},
): BlockState => ({
  id,
  x,
  y,
  hp: 3,
  kind,
  crystal: 1,
  alive: true,
  slow: 0,
  hits: 0,
  ...extra,
});

describe('nullbound kernel determinism', () => {
  it('replays an action log to byte-for-byte identical snapshots and detects tampering', () => {
    const seed = 4096;
    const hostA = createCoreboundHost(seed);
    const hostB = createCoreboundHost(seed);

    // Run a real Matter-driven shot to capture a realistic STEP observation.
    const sim = createGame(seed, 'endless', 0);
    const shot = aim(sim, 210, 260);
    expect(launch(sim, shot.angle, shot.power)).toBe(true);
    step(sim, 60);

    const actions: CoreboundAction[] = [
      { type: 'START', payload: { mode: 'endless', sector: 0 } },
      {
        type: 'LAUNCH',
        payload: {
          angle: shot.angle,
          power: shot.power,
          overdrive: false,
          balls: [
            {
              id: 1,
              x: 210,
              y: 648,
              vx: Math.cos(shot.angle) * shot.power,
              vy: Math.sin(shot.angle) * shot.power,
              radius: 8,
              damage: 2,
              alive: true,
              hits: 0,
              pierce: false,
              phase: false,
              recalled: false,
              born: 0,
            },
          ],
        },
      },
      {
        type: 'STEP',
        payload: {
          observation: {
            ticks: sim.ticks,
            blocks: structuredClone(sim.blocks),
            balls: structuredClone(sim.balls),
            status: sim.status,
            destroyed: sim.destroyed,
            coreBroken: sim.coreBroken,
            crystals: sim.crystals,
            bank: sim.bank + 40,
            dailyScore: sim.dailyScore,
            combo: sim.combo,
            bestCombo: sim.bestCombo,
            lastGain: sim.lastGain,
            stageBonus: sim.stageBonus,
            echoCount: sim.echoCount,
            unlocked: 5,
            bestShots: [...sim.bestShots],
            log: [...sim.log],
          },
        },
      },
      { type: 'BUY_TOOL', payload: { id: 'prism' } },
      { type: 'SELECT_TOOL', payload: { id: 'prism' } },
      { type: 'UPGRADE_TOOL', payload: { id: 'prism' } },
    ];

    for (const action of actions) {
      hostA.dispatch(action);
      hostB.dispatch(action);
    }

    const snapA = hostA.getState();
    const snapB = hostB.getState();
    expect(JSON.stringify(snapA)).toBe(JSON.stringify(snapB));
    expect(computeStateChecksum(snapA)).toBe(computeStateChecksum(snapB));

    const replay = hostA.replay(seed, actions, hostA.getJournal());
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(computeStateChecksum(snapA));

    const tampered: CoreboundAction[] = [
      actions[0],
      { ...actions[1], type: 'LAUNCH', payload: { ...actions[1].payload, overdrive: true } },
      ...actions.slice(2),
    ];
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('supports save/load checkpoints, restoreWithKernel, and deterministic rewind', () => {
    const game = createGame(777, 'campaign', 0);
    const shot = aim(game, 135, 500);
    expect(launch(game, shot.angle, shot.power)).toBe(true);
    step(game, 45);

    const savedKernel = serializeKernel(game);
    const restored = restoreWithKernel(structuredClone(game), savedKernel);
    expect(JSON.stringify(restored)).toBe(JSON.stringify(game));

    // Legacy save without kernel string still hydrates cleanly.
    const legacyRestored = restoreWithKernel(structuredClone(game));
    expect(validGame(legacyRestored)).toBe(true);
    expect(legacyRestored.ticks).toBe(game.ticks);

    // Rewind test on EngineHost directly.
    const host = createCoreboundHost(777);
    host.load(savedKernel);
    const beforeUpgrade = host.getState();
    host.dispatch({
      type: 'STEP',
      payload: {
        observation: {
          ticks: game.ticks + 1,
          blocks: structuredClone(game.blocks),
          balls: structuredClone(game.balls),
          status: game.status,
          destroyed: game.destroyed,
          coreBroken: game.coreBroken,
          crystals: game.crystals,
          bank: game.bank + 20,
          dailyScore: game.dailyScore,
          combo: game.combo,
          bestCombo: game.bestCombo,
          lastGain: game.lastGain,
          stageBonus: game.stageBonus,
          echoCount: game.echoCount,
          unlocked: game.unlocked,
          bestShots: [...game.bestShots],
          log: [...game.log],
        },
      },
    });
    const afterBank = host.getState();
    expect(afterBank.entities.game.bank).toBe(game.bank + 20);
    const rewound = host.rewind(1);
    expect(computeStateChecksum(rewound)).toBe(computeStateChecksum(beforeUpgrade));
    expect(coreboundDefinition.id).toBe('corebound');
  });

  it('validates shelf support via TopologyGraph and detects severed shelves', () => {
    const connected = [
      makeBlock('top', 210, 100, 'ore'),
      makeBlock('mid', 210, 154, 'ore'),
      makeBlock('low', 210, 208, 'ore'),
      makeBlock('anchor-side', 340, 260, 'anchor'),
      makeBlock('hanging', 340, 314, 'ore'),
    ];
    expect(findUnsupportedBlockIds(connected)).toEqual([]);
    expect(isBlockSupported(connected, 'low')).toBe(true);
    expect(isBlockSupported(connected, 'hanging')).toBe(true);

    // Sever 'top' and 'anchor-side' -> 'mid', 'low', 'hanging' lose support.
    const severed = connected.map((b) =>
      b.id === 'top' || b.id === 'anchor-side' ? { ...b, alive: false } : b,
    );
    const unsupported = findUnsupportedBlockIds(severed);
    expect(unsupported.sort()).toEqual(['hanging', 'low', 'mid']);
    const graph = buildSupportTopology(severed, 'low');
    expect(graph.nodes.has('mid')).toBe(true);
    expect(isBlockSupported(severed, 'low')).toBe(false);
  });

  it('runs 10 seeds x 60+ steps with zero deadlocks, NaNs, or invalid states', () => {
    const master = new DeterministicPRNG(20261204);
    for (let run = 0; run < 10; run++) {
      const seed = master.nextInt(1, 999999);
      expect(sectorFor(run, seed).blocks.length).toBeGreaterThan(0);

      const game = createGame(seed, 'endless', run);
      let stepsExecuted = 0;
      for (let turn = 0; turn < 90 && stepsExecuted < 65; turn++) {
        if (game.status === 'won') {
          expect(nextSector(game)).toBe(true);
        } else if (game.status === 'lost') {
          break;
        } else if (game.status === 'aim') {
          const target =
            game.blocks.find((b) => b.alive && b.core) ??
            game.blocks.find((b) => b.alive) ??
            { x: 210, y: 285 };
          const shot = aim(game, target.x, target.y);
          expect(launch(game, shot.angle, shot.power)).toBe(true);
        } else {
          step(game, 1);
        }
        stepsExecuted++;
        expect(validGame(game)).toBe(true);
        expect(Number.isFinite(game.crystals)).toBe(true);
        expect(Number.isFinite(game.bank)).toBe(true);
        for (const ball of game.balls) {
          expect(Number.isFinite(ball.x)).toBe(true);
          expect(Number.isFinite(ball.y)).toBe(true);
        }
      }
      expect(stepsExecuted).toBeGreaterThanOrEqual(50);
    }
  });
});
