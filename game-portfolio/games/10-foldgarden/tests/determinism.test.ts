import { describe, it, expect } from 'vitest';
import {
  DeterministicPRNG,
  computeStateChecksum,
  isGraphSolvable,
} from '@nullbound/core';
import {
  GARDENS,
  buildGardenTopology,
  createFoldGardenHost,
  createGarden,
  findHintMove,
  follow,
  type FoldGardenAction,
} from '../src/sim';

describe('@nullbound/core determinism and replay', () => {
  it('replays an identical action log to byte-for-byte identical snapshots and checksums', () => {
    const seed = 20261204;
    const actions: FoldGardenAction[] = [
      { type: 'START_GARDEN', payload: { level: 40, seed, daily: true } },
    ];

    const hostA = createFoldGardenHost(seed);
    hostA.dispatch(actions[0]);
    for (let step = 0; step < 8; step++) {
      const g = hostA.getState().entities.garden!;
      const hint = findHintMove(g);
      if (!hint) break;
      const action: FoldGardenAction =
        hint.kind === 'lift'
          ? { type: 'LIFT_TERRACE', payload: { tile: hint.tile } }
          : { type: 'TURN_TERRACE', payload: { tile: hint.tile } };
      actions.push(action);
      hostA.dispatch(action);
    }

    const hostB = createFoldGardenHost(seed);
    for (const action of actions) {
      hostB.dispatch(action);
    }

    const snapA = hostA.getState();
    const snapB = hostB.getState();
    expect(JSON.stringify(snapA)).toBe(JSON.stringify(snapB));
    expect(computeStateChecksum(snapA)).toBe(computeStateChecksum(snapB));

    const replay = hostA.replay(seed, actions, hostA.getJournal());
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(computeStateChecksum(snapA));

    const tampered: FoldGardenAction[] = [
      actions[0],
      { type: 'LIFT_TERRACE', payload: { tile: 0 } },
      ...actions.slice(2),
    ];
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('supports checkpoint save/load and deterministic rewind', () => {
    const seed = 91033;
    const host = createFoldGardenHost(seed);
    host.dispatch({ type: 'START_GARDEN', payload: { level: 35, seed, daily: true } });

    const g0 = host.getState().entities.garden!;
    const move1 = findHintMove(g0)!;
    const action1: FoldGardenAction =
      move1.kind === 'lift'
        ? { type: 'LIFT_TERRACE', payload: { tile: move1.tile } }
        : { type: 'TURN_TERRACE', payload: { tile: move1.tile } };
    const after1 = host.dispatch(action1);

    const checkpoint = host.save();
    const restored = createFoldGardenHost(seed);
    expect(restored.load(checkpoint)).toEqual(after1.snapshot);

    const g1 = host.getState().entities.garden!;
    const move2 = findHintMove(g1)!;
    const action2: FoldGardenAction =
      move2.kind === 'lift'
        ? { type: 'LIFT_TERRACE', payload: { tile: move2.tile } }
        : { type: 'TURN_TERRACE', payload: { tile: move2.tile } };
    const after2 = host.dispatch(action2);
    expect(restored.dispatch(action2)).toEqual(after2);

    expect(host.rewind(1)).toEqual(after1.snapshot);
    expect(host.dispatch(action2)).toEqual(after2);
  });

  it('validates TopologyGraph solvability across all 48 campaign gardens', () => {
    for (let level = 0; level < GARDENS; level++) {
      const garden = createGarden(level);
      const solutionGraph = buildGardenTopology(garden, true);
      expect(isGraphSolvable(solutionGraph), `level ${level}`).toBe(true);
    }
  });

  it('runs 10 distinct seeds with 50+ steps each without deadlocks or NaN values', () => {
    const seeds = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010];
    for (const [idx, seed] of seeds.entries()) {
      const level = (idx * 5) % GARDENS;
      const host = createFoldGardenHost(seed);
      const prng = new DeterministicPRNG(seed);
      host.dispatch({ type: 'START_GARDEN', payload: { level, seed, daily: true } });

      let steps = 0;
      while (steps < 55) {
        const snap = host.getState();
        const g = snap.entities.garden!;
        expect(Number.isNaN(snap.entities.score)).toBe(false);
        expect(Number.isNaN(g.moves)).toBe(false);

        if (g.status !== 'playing') {
          host.dispatch({
            type: 'START_GARDEN',
            payload: { level: (level + steps) % GARDENS, seed: seed + steps, daily: true },
          });
          steps++;
          continue;
        }

        const hint = findHintMove(g);
        if (hint && g.moves < g.budget) {
          host.dispatch({
            type: hint.kind === 'lift' ? 'LIFT_TERRACE' : 'TURN_TERRACE',
            payload: { tile: hint.tile },
          });
        } else if (follow(g).won || g.moves >= g.budget) {
          host.dispatch({ type: 'RELEASE_SEED', payload: {} });
        } else {
          const tile = prng.nextInt(0, g.directions.length - 1);
          host.dispatch({ type: 'TURN_TERRACE', payload: { tile } });
        }
        steps++;
      }

      expect(steps).toBeGreaterThanOrEqual(50);
    }
  });
});
