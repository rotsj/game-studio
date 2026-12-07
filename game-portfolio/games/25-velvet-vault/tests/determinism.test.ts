import { describe, expect, it } from 'vitest';
import { computeStateChecksum, DeterministicPRNG } from '@nullbound/core';
import { createVelvetHost, type VelvetAction } from '../src/sim/kernel';
import { initial, saveValid, type Game } from '../src/rules';
import { chooseAction } from './helpers/policy';

function toVelvetAction(g: Game): VelvetAction {
  const a = chooseAction(g);
  if (a.type === 'toggle') return { type: 'TOGGLE_DIE', payload: { index: a.index } };
  if (a.type === 'reroll') return { type: 'REROLL', payload: {} };
  if (a.type === 'buy') return { type: 'BUY_TOOL', payload: { tool: a.tool } };
  return { type: 'ATTEMPT', payload: { index: a.index } };
}

function assertNoNaN(value: unknown): void {
  if (typeof value === 'number') {
    expect(Number.isNaN(value)).toBe(false);
    expect(Number.isFinite(value)).toBe(true);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) assertNoNaN(item);
    return;
  }
  if (value && typeof value === 'object') {
    for (const v of Object.values(value)) assertNoNaN(v);
  }
}

describe('Velvet Vault @nullbound/core determinism', () => {
  it('replays identical (seed, actionLog) sequences to byte-identical snapshots', () => {
    const seed = 1337;
    const hostA = createVelvetHost(seed);
    const hostB = createVelvetHost(seed);

    const actions: VelvetAction[] = [
      { type: 'START_RUN', payload: { seed, mode: 'run', tools: ['velvetGlove'], day: 4 } },
    ];
    hostA.dispatch(actions[0]);

    for (let step = 0; step < 30; step++) {
      const g = hostA.getState().entities;
      if (g.status !== 'playing') break;
      const action = toVelvetAction(g);
      actions.push(action);
      hostA.dispatch(action);
    }

    for (const action of actions) {
      hostB.dispatch(action);
    }

    const snapA = hostA.getState();
    const snapB = hostB.getState();
    expect(JSON.stringify(snapA)).toBe(JSON.stringify(snapB));
    expect(computeStateChecksum(snapA)).toBe(computeStateChecksum(snapB));

    const verified = hostA.replay(seed, actions, hostA.getJournal());
    expect(verified.valid).toBe(true);
    expect(verified.finalChecksum).toBe(computeStateChecksum(snapA));

    const tampered: VelvetAction[] = [
      actions[0],
      { type: 'TOGGLE_DIE', payload: { index: 3 } },
      ...actions.slice(2),
    ];
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('persists and restores PRNG stream and state via save() and load()', () => {
    const seed = 4242;
    const host = createVelvetHost(seed);
    host.dispatch({ type: 'START_RUN', payload: { seed, mode: 'run', tools: [], day: 12 } });
    host.dispatch({ type: 'TOGGLE_DIE', payload: { index: 0 } });
    host.dispatch({ type: 'REROLL', payload: {} });

    const serialized = host.save();
    const restored = createVelvetHost(1);
    const loaded = restored.load(serialized);
    expect(JSON.stringify(loaded)).toBe(JSON.stringify(host.getState()));

    const nextA = host.dispatch({ type: 'REROLL', payload: {} });
    const nextB = restored.dispatch({ type: 'REROLL', payload: {} });
    expect(JSON.stringify(nextA)).toBe(JSON.stringify(nextB));
    expect(computeStateChecksum(nextA.snapshot)).toBe(computeStateChecksum(nextB.snapshot));
  });

  it('supports deterministic rewind and continuation', () => {
    const seed = 9001;
    const host = createVelvetHost(seed);
    host.dispatch({ type: 'START_RUN', payload: { seed, mode: 'endless', tools: [], day: 7 } });
    for (let i = 0; i < 6; i++) {
      host.dispatch(toVelvetAction(host.getState().entities));
    }

    const checkpoint = host.getState();
    const future1 = host.dispatch({ type: 'REROLL', payload: {} });
    const future2 = host.dispatch(toVelvetAction(future1.snapshot.entities));

    const rewound = host.rewind(2);
    expect(JSON.stringify(rewound)).toBe(JSON.stringify(checkpoint));

    const replay1 = host.dispatch({ type: 'REROLL', payload: {} });
    const replay2 = host.dispatch(toVelvetAction(replay1.snapshot.entities));
    expect(JSON.stringify(replay1)).toBe(JSON.stringify(future1));
    expect(JSON.stringify(replay2)).toBe(JSON.stringify(future2));
  });

  it('hydrates valid legacy saves and ignores corrupt payloads', () => {
    const host = createVelvetHost(1);
    const legacy = initial(55, 'run', ['falseBadge'], 19);
    const hydrated = host.dispatch({ type: 'HYDRATE_RUN', payload: { game: legacy } });
    expect(hydrated.snapshot.entities).toEqual(legacy);

    const corrupt = { ...legacy, dice: [1, 2] } as unknown as Game;
    const afterCorrupt = host.dispatch({ type: 'HYDRATE_RUN', payload: { game: corrupt } });
    expect(afterCorrupt.snapshot.entities).toEqual(legacy);
  });

  it('completes 60+ steps across 10 distinct seeds with zero deadlocks or NaN values', () => {
    const prng = new DeterministicPRNG(2525);
    const seeds = Array.from({ length: 10 }, () => prng.nextInt(1, 100_000));

    for (const seed of seeds) {
      const host = createVelvetHost(seed);
      let runIndex = 0;
      host.dispatch({
        type: 'START_RUN',
        payload: { seed, mode: 'endless', tools: ['velvetGlove'], day: 15 },
      });

      for (let step = 0; step < 65; step++) {
        const g = host.getState().entities;
        if (g.status !== 'playing') {
          runIndex++;
          host.dispatch({
            type: 'START_RUN',
            payload: { seed: seed + runIndex, mode: 'endless', tools: ['velvetGlove'], day: 15 },
          });
        } else {
          host.dispatch(toVelvetAction(g));
        }
        const snap = host.getState();
        assertNoNaN(snap);
        expect(saveValid(snap.entities)).toBe(true);
      }

      expect(host.getState().tick).toBeGreaterThanOrEqual(65);
    }
  });
});
