import { describe, it, expect } from 'vitest';
import {
  DeterministicPRNG,
  EngineHost,
  computeStateChecksum,
} from '@nullbound/core';
import {
  buildMissionTopology,
  createRookwakeDefinition,
  createRookwakeHost,
  isMissionTopologySolvable,
  legal,
  missions,
  validState,
  type Pos,
  type RookwakeAction,
} from '../src/rules';

function legalTargets(state: ReturnType<ReturnType<typeof createRookwakeHost>['getState']>['entities']): Pos[] {
  const targets: Pos[] = [];
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 5; x++) {
      const to = { x, y };
      if (legal(state, to)) targets.push(to);
    }
  }
  return targets;
}

describe('@nullbound/core determinism and replay for 03-rookwake', () => {
  it('produces byte-for-byte identical snapshots when replaying an action log from a fixed seed', () => {
    const seed = 20261203;
    const actions: RookwakeAction[] = [
      { type: 'START_WATCH', payload: { mission: 0 } },
      { type: 'MOVE', payload: { to: { x: 2, y: 3 } } },
      { type: 'MOVE', payload: { to: { x: 4, y: 3 } } },
      { type: 'MOVE', payload: { to: { x: 4, y: 1 } } },
      { type: 'MOVE', payload: { to: { x: 4, y: 0 } } },
      { type: 'START_WATCH', payload: { mission: 6 } },
      { type: 'WAIT', payload: {} },
      { type: 'MOVE', payload: { to: { x: 2, y: 3 } } },
    ];

    const hostA = createRookwakeHost(0, seed);
    const hostB = createRookwakeHost(0, seed);

    for (const action of actions) {
      hostA.dispatch(action);
      hostB.dispatch(action);
    }

    const snapshotA = hostA.getState();
    const snapshotB = hostB.getState();

    expect(JSON.stringify(snapshotB)).toBe(JSON.stringify(snapshotA));
    expect(computeStateChecksum(snapshotB)).toBe(computeStateChecksum(snapshotA));
    expect(snapshotA.entities.mission).toBe(6);

    const replay = hostB.replay(seed, actions, hostA.getJournal());
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(computeStateChecksum(snapshotA));
  });

  it('preserves deterministic continuation across save/load and rewind', () => {
    const seed = 918273;
    const host = createRookwakeHost(2, seed);
    const first: RookwakeAction = { type: 'MOVE', payload: { to: { x: 0, y: 5 } } };
    const second: RookwakeAction = { type: 'MOVE', payload: { to: { x: 0, y: 2 } } };

    host.dispatch(first);
    const saved = host.save();
    const secondResult = host.dispatch(second);

    const restored = new EngineHost(createRookwakeDefinition(2, seed));
    restored.load(saved);
    const restoredSecond = restored.dispatch(second);
    expect(JSON.stringify(restoredSecond.snapshot)).toBe(JSON.stringify(secondResult.snapshot));

    host.rewind(1);
    const rewoundSecond = host.dispatch(second);
    expect(JSON.stringify(rewoundSecond.snapshot)).toBe(JSON.stringify(secondResult.snapshot));
  });

  it('validates every mission grid as a solvable @nullbound/core topology graph', () => {
    for (let mission = 0; mission < missions.length; mission++) {
      const graph = buildMissionTopology(mission);
      expect(graph.nodes.size).toBeGreaterThan(0);
      expect(isMissionTopologySolvable(mission)).toBe(true);
    }
  });

  it('survives multi-seed and 50+ step stress runs with zero deadlocks or NaN values', () => {
    const seeds = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010, 1111, 1212];

    for (const seed of seeds) {
      const rng = new DeterministicPRNG(seed);
      const host = createRookwakeHost(0, seed);
      const actions: RookwakeAction[] = [];

      for (let step = 0; step < 60; step++) {
        const current = host.getState().entities;
        let action: RookwakeAction;

        if (current.status !== 'play' || step % 10 === 0) {
          const nextMission = rng.nextInt(0, missions.length - 1);
          action = { type: 'START_WATCH', payload: { mission: nextMission } };
        } else {
          const targets = legalTargets(current);
          expect(targets.length).toBeGreaterThan(0);
          if (rng.nextInt(0, 5) === 0) {
            action = { type: 'WAIT', payload: {} };
          } else {
            const pick = targets[rng.nextInt(0, targets.length - 1)];
            action = { type: 'MOVE', payload: { to: pick } };
          }
        }

        actions.push(action);
        const result = host.dispatch(action);
        const snap = result.snapshot;
        const s = snap.entities;

        expect(validState(s)).toBe(true);
        expect(Number.isFinite(snap.tick)).toBe(true);
        expect(Number.isFinite(s.score)).toBe(true);
        expect(Number.isFinite(s.health)).toBe(true);
        expect(Number.isFinite(s.turn)).toBe(true);
        expect(Number.isFinite(s.chain)).toBe(true);
        expect(Number.isFinite(s.bestChain)).toBe(true);
        expect(Number.isFinite(s.bonusTurns)).toBe(true);
        expect(Number.isFinite(s.lastGain)).toBe(true);
        expect(['play', 'win', 'loss']).toContain(s.status);
      }

      const replay = host.replay(seed, actions, host.getJournal());
      expect(replay.valid).toBe(true);
    }
  });
});
