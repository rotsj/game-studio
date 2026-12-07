import { describe, it, expect } from 'vitest';
import { computeStateChecksum, DeterministicPRNG, EngineHost } from '@nullbound/core';
import { Table, fresh, valid, stations } from '../src/rules';
import {
  createRicochetHost,
  pickDailyStation,
  ricochetDefinition,
  type RicochetAction,
} from '../src/sim/kernel';

function buildSampleActions(station: number, steps = 65): RicochetAction[] {
  const host = createRicochetHost(100 + station);
  const startAction: RicochetAction = {
    type: 'START_STATION',
    payload: { station, mode: 'campaign' },
  };
  host.dispatch(startAction);
  const table = new Table(host.getState().entities);
  table.aimLaunch(18, -150);
  table.plunger();

  const actions: RicochetAction[] = [startAction];
  for (let i = 0; i < steps; i++) {
    if (i % 17 === 0) table.plunger();
    if (i % 9 === 0) table.flip(i % 2 === 0);
    const { events, drainedCount } = table.stepPhysics();
    const stepAction: RicochetAction = {
      type: 'STEP_OBSERVATION',
      payload: {
        events,
        drainedCount,
        physics: table.snapshot(),
        dayKey: '2026-12-04',
      },
    };
    host.dispatch(stepAction);
    table.save = host.getState().entities;
    table.sync();
    actions.push(stepAction);
  }
  return actions;
}

describe('nullbound determinism and replay', () => {
  it('replays identical (seed, actionLog) sequences to byte-identical snapshots and checksums', () => {
    const seed = 20261204;
    const actions = buildSampleActions(0, 60);

    const hostA = createRicochetHost(seed);
    const hostB = createRicochetHost(seed);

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

    const tampered: RicochetAction[] = [
      ...actions.slice(0, -1),
      {
        type: 'STEP_OBSERVATION',
        payload: {
          events: [{ type: 'relay', relay: 0, carrier: 0 }],
          drainedCount: 0,
          physics: null,
          dayKey: '2026-12-04',
        },
      },
    ];
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('persists checkpoints via save()/load() and supports deterministic rewind()', () => {
    const seed = 777;
    const actions = buildSampleActions(14, 30);

    const host = createRicochetHost(seed);
    for (let i = 0; i < 15; i++) {
      host.dispatch(actions[i]);
    }
    const midSnap = host.getState();
    const checkpoint = host.save();

    const restored = new EngineHost(ricochetDefinition);
    expect(restored.load(checkpoint)).toEqual(midSnap);

    for (let i = 15; i < actions.length; i++) {
      const resA = host.dispatch(actions[i]);
      const resB = restored.dispatch(actions[i]);
      expect(JSON.stringify(resA)).toBe(JSON.stringify(resB));
    }

    const rewound = host.rewind(5);
    expect(rewound.tick).toBe(actions.length - 5);
    for (let i = actions.length - 5; i < actions.length; i++) {
      host.dispatch(actions[i]);
    }
    expect(computeStateChecksum(host.getState())).toBe(computeStateChecksum(restored.getState()));
  });

  it('hydrates legacy saves without losing progress', () => {
    const legacy = fresh(5);
    legacy.unlocked = 12;
    legacy.tuned = 4;
    legacy.circuits = ['vector coil'];
    legacy.score = 420;

    const host = createRicochetHost(1);
    const res = host.dispatch({ type: 'HYDRATE_SAVE', payload: { save: legacy } });
    expect(res.snapshot.entities).toEqual(legacy);
    expect(valid(res.snapshot.entities)).toBe(true);
  });

  it('uses DeterministicPRNG for repeatable daily station selection', () => {
    const d1 = pickDailyStation('2026-12-04');
    const d2 = pickDailyStation('2026-12-04');
    expect(d1).toBe(d2);
    expect(d1).toBeGreaterThanOrEqual(0);
    expect(d1).toBeLessThan(stations.length);
  });

  it('survives 10 seeds x 65+ steps across all station families with zero deadlocks or NaNs', () => {
    const seeds = [1, 7, 13, 42, 99, 256, 1024, 4096, 8192, 65535];

    for (const seed of seeds) {
      const rng = new DeterministicPRNG(seed);
      const station = rng.nextInt(0, stations.length - 1);
      const host = createRicochetHost(seed);
      host.dispatch({
        type: 'START_STATION',
        payload: { station, mode: seed % 2 === 0 ? 'endless' : 'daily' },
      });

      const table = new Table(host.getState().entities);
      for (let step = 0; step < 65; step++) {
        if (step % 15 === 0) {
          table.aimLaunch(rng.nextInt(-80, 80), rng.nextInt(-200, -110));
          table.plunger();
        }
        if (step % 6 === 0) {
          table.flip(rng.nextInt(0, 1) === 0);
        }
        const { events, drainedCount } = table.stepPhysics();
        host.dispatch({
          type: 'STEP_OBSERVATION',
          payload: {
            events,
            drainedCount,
            physics: table.snapshot(),
            dayKey: '2026-12-04',
          },
        });
        table.save = host.getState().entities;
        table.sync();

        const current = host.getState().entities;
        expect(valid(current)).toBe(true);
        expect(Number.isFinite(current.score)).toBe(true);
        expect(
          table.balls.every((b) => Number.isFinite(b.position.x) && Number.isFinite(b.position.y)),
        ).toBe(true);
      }
    }
  });
});
