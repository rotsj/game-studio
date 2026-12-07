import { describe, it, expect } from 'vitest';
import {
  DeterministicPRNG,
  EngineHost,
  computeStateChecksum,
} from '@nullbound/core';
import {
  createBrambleAtlasDefinition,
  createBrambleAtlasHost,
  valid,
  type BrambleAtlasAction,
  type Run,
} from '../src/rules';
import { chooseAction } from './policy';

function toAction(r: Run): BrambleAtlasAction {
  const step = chooseAction(r, true);
  if (step.kind === 'play') return { type: 'PLAY_CARD', payload: { id: step.id } };
  if (step.kind === 'end') return { type: 'END_TURN', payload: {} };
  if (step.kind === 'reward') return { type: 'CHOOSE_REWARD', payload: { id: step.id } };
  return { type: 'CHOOSE_ROUTE', payload: { choice: step.id as 'shelter' | 'ridge' } };
}

describe('@nullbound/core determinism and replay for 04-bramble-atlas', () => {
  it('produces byte-for-byte identical snapshots when replaying an action log from a fixed seed', () => {
    const seed = 83685;
    const style = 0;
    const hostA = createBrambleAtlasHost({ seed, style });
    const actions: BrambleAtlasAction[] = [];

    for (let step = 0; step < 30; step++) {
      const current = hostA.getState().entities;
      if (current.phase === 'won' || current.phase === 'lost') break;
      const action = toAction(current);
      actions.push(action);
      hostA.dispatch(action);
    }

    const hostB = createBrambleAtlasHost({ seed, style });
    for (const action of actions) {
      hostB.dispatch(action);
    }

    const snapshotA = hostA.getState();
    const snapshotB = hostB.getState();

    expect(JSON.stringify(snapshotB)).toBe(JSON.stringify(snapshotA));
    expect(computeStateChecksum(snapshotB)).toBe(computeStateChecksum(snapshotA));

    const replayResult = hostB.replay(seed, actions, hostA.getJournal());
    expect(replayResult.valid).toBe(true);
    expect(replayResult.finalChecksum).toBe(computeStateChecksum(snapshotA));
  });

  it('preserves deterministic continuation across save/load, rewind, and encounter retry', () => {
    const seed = 83588;
    const style = 1;
    const host = createBrambleAtlasHost({ seed, style });
    const entryHand = [...host.getState().entities.hand];
    const entryDeck = [...host.getState().entities.deck];

    const firstAction = toAction(host.getState().entities);
    host.dispatch(firstAction);

    const saved = host.save();
    const secondAction = toAction(host.getState().entities);
    const secondResult = host.dispatch(secondAction);

    const restored = new EngineHost(createBrambleAtlasDefinition({ seed, style }));
    restored.load(saved);
    const restoredSecond = restored.dispatch(secondAction);
    expect(JSON.stringify(restoredSecond.snapshot)).toBe(JSON.stringify(secondResult.snapshot));

    host.rewind(1);
    const rewoundSecond = host.dispatch(secondAction);
    expect(JSON.stringify(rewoundSecond.snapshot)).toBe(JSON.stringify(secondResult.snapshot));

    // Advance via END_TURN until lost or phase change, then verify RETRY_ENCOUNTER restores checkpoint
    let guard = 0;
    while (host.getState().entities.phase === 'battle' && guard < 20) {
      host.dispatch({ type: 'END_TURN', payload: {} });
      guard++;
    }
    if (host.getState().entities.phase === 'lost') {
      const retried = host.dispatch({ type: 'RETRY_ENCOUNTER', payload: {} }).snapshot.entities;
      expect(retried.phase).toBe('battle');
      expect(retried.hand).toEqual(entryHand);
      expect(retried.deck).toEqual(entryDeck);
    }
  });

  it('survives multi-seed and 50+ step stress runs with zero deadlocks or NaN values', () => {
    const seeds = [
      83491, 83588, 83685, 83782, 83879, 83976, 84073, 84170, 84267, 84364, 84461, 84558,
    ];

    for (let idx = 0; idx < seeds.length; idx++) {
      const seed = seeds[idx];
      const style = idx % 3;
      const rng = new DeterministicPRNG(seed);
      const host = createBrambleAtlasHost({ seed, style });
      const actions: BrambleAtlasAction[] = [];

      for (let step = 0; step < 60; step++) {
        const current = host.getState().entities;
        let action: BrambleAtlasAction;
        if (current.phase === 'won' || current.phase === 'lost') {
          if (current.phase === 'lost' && rng.nextInt(0, 1) === 0) {
            action = { type: 'RETRY_ENCOUNTER', payload: {} };
          } else {
            action = {
              type: 'START_RUN',
              payload: { seed: rng.nextInt(1000, 999999), style: rng.nextInt(0, 2) },
            };
          }
        } else {
          action = toAction(current);
        }

        actions.push(action);
        const result = host.dispatch(action);
        const snap = result.snapshot;
        const run = snap.entities;

        expect(valid(run)).toBe(true);
        expect(Number.isFinite(snap.tick)).toBe(true);
        expect(Number.isFinite(run.spirit)).toBe(true);
        expect(Number.isFinite(run.foe)).toBe(true);
        expect(Number.isFinite(run.score)).toBe(true);
        expect(Number.isFinite(run.rng)).toBe(true);
        expect(['battle', 'reward', 'route', 'won', 'lost']).toContain(run.phase);
      }

      const replay = host.replay(seed, actions, host.getJournal());
      expect(replay.valid).toBe(true);
    }
  });
});
