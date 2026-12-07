import { describe, it, expect } from 'vitest';
import {
  DeterministicPRNG,
  EngineHost,
  computeStateChecksum,
} from '@nullbound/core';
import {
  CHARTS,
  createTideglassDefinition,
  createTideglassHost,
  type TideglassAction,
} from '../src/game';

describe('@nullbound/core determinism and replay for 01-tideglass', () => {
  it('produces byte-for-byte identical snapshots when replaying an action log from a fixed seed', () => {
    const seed = 20261203;
    const level = 42;
    const hostA = createTideglassHost({ level, seed, daily: true });
    const unlocked = hostA
      .getState()
      .entities.locked.map((locked, index) => (locked ? -1 : index))
      .filter((index) => index >= 0);

    const actions: TideglassAction[] = unlocked
      .slice(0, 6)
      .map((index) => ({ type: 'TURN', payload: { index } }));

    for (const action of actions) hostA.dispatch(action);

    const hostB = createTideglassHost({ level, seed, daily: true });
    for (const action of actions) hostB.dispatch(action);

    const snapshotA = hostA.getState();
    const snapshotB = hostB.getState();

    expect(JSON.stringify(snapshotB)).toBe(JSON.stringify(snapshotA));
    expect(computeStateChecksum(snapshotB)).toBe(computeStateChecksum(snapshotA));

    const replayResult = hostB.replay(seed, actions, hostA.getJournal());
    expect(replayResult.valid).toBe(true);
    expect(replayResult.finalChecksum).toBe(computeStateChecksum(snapshotA));
  });

  it('preserves deterministic continuation across save/load and rewind', () => {
    const seed = 918273;
    const level = 15;
    const host = createTideglassHost({ level, seed, daily: true });
    const unlocked = host
      .getState()
      .entities.locked.map((locked, index) => (locked ? -1 : index))
      .filter((index) => index >= 0);

    const firstAction: TideglassAction = { type: 'TURN', payload: { index: unlocked[0] } };
    const secondAction: TideglassAction = { type: 'TURN', payload: { index: unlocked[1] } };

    host.dispatch(firstAction);
    const saved = host.save();
    const secondResult = host.dispatch(secondAction);

    const restored = new EngineHost(createTideglassDefinition({ level, seed, daily: true }));
    restored.load(saved);
    const restoredSecond = restored.dispatch(secondAction);
    expect(JSON.stringify(restoredSecond.snapshot)).toBe(JSON.stringify(secondResult.snapshot));

    host.rewind(1);
    const rewoundSecond = host.dispatch(secondAction);
    expect(JSON.stringify(rewoundSecond.snapshot)).toBe(JSON.stringify(secondResult.snapshot));
  });

  it('survives multi-seed and 50+ step stress runs with zero deadlocks or NaN values', () => {
    const seeds = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010, 1111, 1212];
    const sampleLevels = [0, 5, 12, 24, 36, 48, CHARTS - 1];

    for (const seed of seeds) {
      const rng = new DeterministicPRNG(seed);
      const host = createTideglassHost({ level: 0, seed, daily: true });
      const actions: TideglassAction[] = [];

      // Run 56+ actions across multiple charts per seed
      for (let step = 0; step < 56; step++) {
        const current = host.getState().entities;
        let action: TideglassAction;
        if (current.status !== 'playing' || step % 8 === 0) {
          const nextLevel = sampleLevels[rng.nextInt(0, sampleLevels.length - 1)];
          const nextSeed = rng.nextInt(1, 999999);
          action = {
            type: 'START_CHART',
            payload: { level: nextLevel, seed: nextSeed, daily: true },
          };
        } else {
          const unlocked = current.locked
            .map((locked, index) => (locked ? -1 : index))
            .filter((index) => index >= 0);
          const pick = unlocked[rng.nextInt(0, unlocked.length - 1)];
          action = { type: 'TURN', payload: { index: pick } };
        }
        actions.push(action);
        const result = host.dispatch(action);
        const snap = result.snapshot;
        const chart = snap.entities;

        expect(Number.isFinite(snap.tick)).toBe(true);
        expect(Number.isFinite(chart.score)).toBe(true);
        expect(Number.isFinite(chart.used)).toBe(true);
        expect(Number.isFinite(chart.combo)).toBe(true);
        expect(Number.isFinite(chart.bestCombo)).toBe(true);
        expect(Number.isFinite(chart.lastGain)).toBe(true);
        expect(['playing', 'won', 'lost']).toContain(chart.status);
      }

      const replay = host.replay(seed, actions, host.getJournal());
      expect(replay.valid).toBe(true);
    }
  });
});
