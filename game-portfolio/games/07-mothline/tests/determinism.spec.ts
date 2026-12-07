import { describe, expect, it } from 'vitest';
import {
  DeterministicPRNG,
  computeStateChecksum,
  createMothlineHost,
  type MothlineAction,
} from '../src/sim/kernel';
import { blockedSlots, gardens, initial, validGarden } from '../src/rules';

function buildActionLog(seed: number, gardenIndex: number): MothlineAction[] {
  const prng = new DeterministicPRNG(seed);
  const blocked = new Set(blockedSlots(gardenIndex));
  const openSlots = Array.from({ length: 16 }, (_, i) => i).filter((i) => !blocked.has(i));
  const kinds = ['amber', 'moon', 'prism'] as const;

  const actions: MothlineAction[] = [{ type: 'START_GARDEN', payload: { garden: gardenIndex } }];

  // Place 3 lamps on open slots
  for (let i = 0; i < 3; i++) {
    const slot = openSlots[(i * 3 + prng.nextInt(0, openSlots.length - 1)) % openSlots.length];
    const kind = kinds[prng.nextInt(0, kinds.length - 1)];
    actions.push({ type: 'PLACE_LAMP', payload: { slot, kind } });
  }

  // Fallback guaranteed placement on first open slot in case random picks collided or exceeded energy
  actions.push({ type: 'PLACE_LAMP', payload: { slot: openSlots[0], kind: 'moon' } });
  actions.push({ type: 'UPGRADE_LAMP', payload: { slot: openSlots[0] } });
  actions.push({ type: 'RELEASE_WAVE', payload: { risk: prng.nextInt(0, 1) === 1 } });

  for (let t = 0; t < 60; t++) {
    actions.push({ type: 'TICK', payload: { dt: 0.05 } });
  }

  return actions;
}

describe('mothline @nullbound/core determinism', () => {
  it('replays identical (seed, actionLog) sequences to byte-identical state snapshots', () => {
    const seed = 70707;
    const actions = buildActionLog(seed, 6);

    const hostA = createMothlineHost(seed);
    const hostB = createMothlineHost(seed);

    for (const action of actions) {
      const resA = hostA.dispatch(action);
      const resB = hostB.dispatch(action);
      expect(resA.events).toEqual(resB.events);
      expect(JSON.stringify(resA.snapshot)).toBe(JSON.stringify(resB.snapshot));
      expect(computeStateChecksum(resA.snapshot)).toBe(computeStateChecksum(resB.snapshot));
    }

    const finalA = hostA.getState();
    const finalB = hostB.getState();
    expect(JSON.stringify(finalA)).toBe(JSON.stringify(finalB));

    const replayResult = hostA.replay(seed, actions, hostA.getJournal());
    expect(replayResult.valid).toBe(true);
    expect(replayResult.finalChecksum).toBe(computeStateChecksum(finalA));

    // Mutating an action breaks replay verification
    const tampered: MothlineAction[] = [
      actions[0],
      { type: 'PLACE_LAMP', payload: { slot: 2, kind: 'prism' } },
      ...actions.slice(2),
    ];
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('preserves deterministic continuation across save/load and rewind', () => {
    const seed = 1337;
    const host = createMothlineHost(seed);
    host.dispatch({ type: 'START_GARDEN', payload: { garden: 4 } });
    host.dispatch({ type: 'PLACE_LAMP', payload: { slot: 5, kind: 'moon' } });
    host.dispatch({ type: 'PLACE_LAMP', payload: { slot: 6, kind: 'prism' } });

    const checkpoint = host.save();
    const restored = createMothlineHost(9999);
    const loadedSnapshot = restored.load(checkpoint);
    expect(JSON.stringify(loadedSnapshot)).toBe(JSON.stringify(host.getState()));

    const nextActions: MothlineAction[] = [
      { type: 'UPGRADE_LAMP', payload: { slot: 6, branch: 'beam' } },
      { type: 'RELEASE_WAVE', payload: { risk: true } },
      { type: 'TICK', payload: { dt: 0.05 } },
      { type: 'TICK', payload: { dt: 0.05 } },
    ];

    for (const action of nextActions) {
      const a = host.dispatch(action);
      const b = restored.dispatch(action);
      expect(JSON.stringify(a.snapshot)).toBe(JSON.stringify(b.snapshot));
      expect(a.events).toEqual(b.events);
    }

    const beforeTick = host.rewind(2);
    expect(beforeTick.entities.time).toBe(0);
    const reTick1 = host.dispatch({ type: 'TICK', payload: { dt: 0.05 } });
    const reTick2 = host.dispatch({ type: 'TICK', payload: { dt: 0.05 } });
    expect(computeStateChecksum(reTick2.snapshot)).toBe(
      computeStateChecksum(restored.getState()),
    );
    expect(reTick1.snapshot.tick).toBeLessThan(reTick2.snapshot.tick);
  });

  it('hydrates valid legacy gardens and ignores invalid ones', () => {
    const host = createMothlineHost(42);
    const before = host.getState();
    const custom = { ...initial(3), energy: 14 };
    const hydrated = host.dispatch({ type: 'HYDRATE_GARDEN', payload: { garden: custom } });
    expect(hydrated.snapshot.entities.garden).toBe(3);
    expect(hydrated.snapshot.entities.energy).toBe(14);

    const invalid = { ...custom, garden: 999 };
    const rejected = host.dispatch({ type: 'HYDRATE_GARDEN', payload: { garden: invalid } });
    expect(rejected.snapshot.entities).toEqual(hydrated.snapshot.entities);
    expect(before.entities.garden).toBe(0);
  });

  it('runs 60+ steps across 10 distinct seeds without deadlocks or NaN values', () => {
    const seeds = [1, 7, 42, 101, 256, 777, 1024, 4096, 9001, 31415];

    for (let i = 0; i < seeds.length; i++) {
      const seed = seeds[i];
      const gardenIndex = (seed + i) % gardens.length;
      const actions = buildActionLog(seed, gardenIndex);
      const host = createMothlineHost(seed);

      for (const action of actions) {
        const step = host.dispatch(action);
        const g = step.snapshot.entities;
        expect(validGarden(g)).toBe(true);
        expect(Number.isFinite(g.energy)).toBe(true);
        expect(Number.isFinite(g.health)).toBe(true);
        expect(Number.isFinite(g.time)).toBe(true);
        expect(Number.isFinite(g.score ?? 0)).toBe(true);
        for (const m of g.moths) {
          expect(Number.isFinite(m.x)).toBe(true);
          expect(Number.isFinite(m.y)).toBe(true);
          expect(Number.isFinite(m.hp)).toBe(true);
        }
      }

      const replay = host.replay(seed, actions, host.getJournal());
      expect(replay.valid).toBe(true);
    }
  });
});
