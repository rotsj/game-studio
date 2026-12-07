import { describe, expect, it } from 'vitest';
import {
  DeterministicPRNG,
  EngineHost,
  computeStateChecksum,
  countercurrentDefinition,
  createCountercurrentHost,
  courses,
  gateX,
  validRace,
  type CountercurrentAction,
} from '../src/rules';
import { helmInput } from '../src/steering';

describe('nullbound kernel determinism and replay', () => {
  it('replays identical (seed, actionLog) sequences to byte-for-byte identical snapshots', () => {
    const seed = 20261203;
    const actions: CountercurrentAction[] = [
      { type: 'START_RACE', payload: { course: 2, hullType: 'drifter', seed } },
    ];

    const hostA = createCountercurrentHost(seed);
    hostA.dispatch(actions[0]);

    for (let tick = 0; tick < 180; tick++) {
      const race = hostA.getState().entities.race;
      if (race.status !== 'race') break;
      const gate = courses[race.course].gates[race.nextGate];
      const target = gate ? gateX(race, gate) : 0;
      const action: CountercurrentAction = {
        type: 'STEP_TICK',
        payload: {
          input: helmInput(race, target),
          dt: 1 / 60,
          wantsBoost: race.charge >= 35,
        },
      };
      actions.push(action);
      hostA.dispatch(action);
    }

    const hostB = createCountercurrentHost(seed);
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

    const tampered = actions.map((a, idx) =>
      idx === 10 && a.type === 'STEP_TICK'
        ? { ...a, payload: { ...a.payload, input: -a.payload.input || 0.9 } }
        : a,
    );
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('supports deterministic save/load and rewind via EngineHost', () => {
    const seed = 424242;
    const host = createCountercurrentHost(seed);
    host.dispatch({ type: 'START_RACE', payload: { course: 0, hullType: 'dart', seed } });

    const stepA: CountercurrentAction = {
      type: 'STEP_TICK',
      payload: { input: 0.4, dt: 1 / 60, wantsBoost: false },
    };
    const stepB: CountercurrentAction = {
      type: 'STEP_TICK',
      payload: { input: -0.25, dt: 1 / 60, wantsBoost: false },
    };

    const afterA = host.dispatch(stepA);
    const saved = host.save();

    const restored = new EngineHost(countercurrentDefinition);
    expect(restored.load(saved)).toEqual(afterA.snapshot);

    const afterB = host.dispatch(stepB);
    expect(restored.dispatch(stepB)).toEqual(afterB);

    expect(host.rewind(1)).toEqual(afterA.snapshot);
    expect(host.dispatch(stepB)).toEqual(afterB);
  });

  it('maintains DeterministicPRNG stream parity across checkpoints', () => {
    const prngA = new DeterministicPRNG(987654);
    const prngB = new DeterministicPRNG(987654);

    const drawsA = Array.from({ length: 12 }, () => prngA.nextInt(0, 1000));
    const checkpoint = prngA.getState();
    const tailA = Array.from({ length: 6 }, () => prngA.nextInt(0, 1000));

    const drawsB = Array.from({ length: 12 }, () => prngB.nextInt(0, 1000));
    expect(drawsA).toEqual(drawsB);

    const resumed = new DeterministicPRNG(1);
    resumed.setState(checkpoint);
    const tailB = Array.from({ length: 6 }, () => resumed.nextInt(0, 1000));
    expect(tailA).toEqual(tailB);
  });

  it('runs multi-seed, multi-step stress tests without deadlocks, NaNs, or invalid states', () => {
    const prng = new DeterministicPRNG(1337);
    const seeds = Array.from({ length: 10 }, () => prng.nextInt(1, 99999999));

    for (let i = 0; i < seeds.length; i++) {
      const seed = seeds[i];
      const course = i % courses.length;
      const hullType = (['drifter', 'dart', 'bulwark'] as const)[i % 3];
      const host = createCountercurrentHost(seed);
      host.dispatch({ type: 'START_RACE', payload: { course, hullType, seed } });

      for (let stepIdx = 0; stepIdx < 120; stepIdx++) {
        const race = host.getState().entities.race;
        if (race.status !== 'race') break;
        const gate = courses[course].gates[race.nextGate];
        const target = gate ? gateX(race, gate) : 0;
        const res = host.dispatch({
          type: 'STEP_TICK',
          payload: {
            input: helmInput(race, target),
            dt: 1 / 60,
            wantsBoost: race.charge >= 35,
          },
        });
        const next = res.snapshot.entities.race;
        expect(validRace(next)).toBe(true);
        expect(Number.isNaN(next.x)).toBe(false);
        expect(Number.isNaN(next.z)).toBe(false);
        expect(Number.isNaN(next.velocity)).toBe(false);
        expect(Number.isNaN(next.speed)).toBe(false);
        expect(Number.isNaN(next.time)).toBe(false);
      }

      const finalRace = host.getState().entities.race;
      expect(finalRace.z).toBeGreaterThan(0);
      expect(finalRace.time).toBeGreaterThan(0);
    }
  });
});
