import { DeterministicPRNG, computeStateChecksum } from '@nullbound/core';
import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  SCENARIOS,
  buildCityTopology,
  isCityNetworkSolvable,
  policyRoute,
  roadPath,
  stats,
  validParcels,
  validateCityTopology,
  type Kind,
} from '../src/city';
import {
  createSunwardHost,
  snapshotChecksum,
  toSunwardAction,
  type SunwardAction,
} from '../src/sim/kernel';

describe('sunward-city @nullbound/core determinism', () => {
  it('replays identical (seed, actionLog) sequences to byte-identical snapshots and checksums', () => {
    const seed = 1701;
    const scenario = 4;
    const route = policyRoute(scenario);
    const actions: SunwardAction[] = [
      { type: 'START_CITY', payload: { scenario, mode: 'campaign', seed } },
      ...route.map(toSunwardAction),
    ];

    const hostA = createSunwardHost(seed);
    const hostB = createSunwardHost(seed);

    let lastA = hostA.getState();
    let lastB = hostB.getState();
    for (const action of actions) {
      lastA = hostA.dispatch(action).snapshot;
      lastB = hostB.dispatch(action).snapshot;
    }

    expect(lastA.entities.city.status).toBe('won');
    expect(snapshotChecksum(lastA)).toBe(snapshotChecksum(lastB));
    expect(JSON.stringify(lastA.entities)).toBe(JSON.stringify(lastB.entities));

    const replay = hostA.replay(seed, actions, hostA.getJournal());
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(computeStateChecksum(lastA));

    const tampered: SunwardAction[] = [
      actions[0],
      { type: 'SET_TAX', payload: { value: 16 } },
      ...actions.slice(2),
    ];
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('supports save/load checkpoints, legacy city hydration, and rewind', () => {
    const seed = 42;
    const host = createSunwardHost(seed);
    host.dispatch({ type: 'START_CITY', payload: { scenario: 0, mode: 'campaign', seed } });
    const entrance = SCENARIOS[0].entrance;
    host.dispatch({ type: 'BUILD', payload: { index: entrance, kind: 'road' } });
    const beforeAdvance = host.dispatch({
      type: 'BUILD',
      payload: { index: entrance - 6, kind: 'home' },
    }).snapshot;

    const saved = host.save();
    const restored = createSunwardHost(seed);
    const loaded = restored.load(saved);
    expect(snapshotChecksum(loaded)).toBe(snapshotChecksum(beforeAdvance));

    const nextAction: SunwardAction = { type: 'ADVANCE', payload: {} };
    const stepA = host.dispatch(nextAction);
    const stepB = restored.dispatch(nextAction);
    expect(snapshotChecksum(stepA.snapshot)).toBe(snapshotChecksum(stepB.snapshot));

    const rewound = host.rewind(1);
    expect(snapshotChecksum(rewound)).toBe(snapshotChecksum(beforeAdvance));
    const replayedStep = host.dispatch(nextAction);
    expect(snapshotChecksum(replayedStep.snapshot)).toBe(snapshotChecksum(stepA.snapshot));

    const legacyHost = createSunwardHost(seed);
    const hydrated = legacyHost.dispatch({
      type: 'HYDRATE_CITY',
      payload: { city: beforeAdvance.entities.city },
    }).snapshot;
    expect(hydrated.entities.city.cells[entrance].kind).toBe('road');
    expect(hydrated.entities.city.cells[entrance - 6].kind).toBe('home');
  });

  it('tracks road network solvability and shortest paths via TopologyGraph', () => {
    const host = createSunwardHost(7);
    const s0 = host.dispatch({
      type: 'START_CITY',
      payload: { scenario: 0, mode: 'campaign', seed: 7 },
    }).snapshot;
    expect(isCityNetworkSolvable(s0.entities.city)).toBe(false);

    const entrance = SCENARIOS[0].entrance;
    host.dispatch({ type: 'BUILD', payload: { index: entrance, kind: 'road' } });
    host.dispatch({ type: 'BUILD', payload: { index: entrance - 6, kind: 'road' } });
    const withHome = host.dispatch({
      type: 'BUILD',
      payload: { index: entrance - 12, kind: 'home' },
    }).snapshot;

    expect(isCityNetworkSolvable(withHome.entities.city)).toBe(true);
    expect(validateCityTopology(withHome.entities.city, true).valid).toBe(true);
    const path = roadPath(withHome.entities.city, entrance - 12);
    expect(path.reachable).toBe(true);
    expect(path.path).toEqual([String(entrance), String(entrance - 6), String(entrance - 12)]);
    expect(buildCityTopology(withHome.entities.city).nodes.size).toBe(36);
  });

  it('runs 10 distinct seeds for 60+ steps with zero deadlocks or NaN values', () => {
    const seeds = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010];

    for (let idx = 0; idx < seeds.length; idx++) {
      const seed = seeds[idx];
      const prng = new DeterministicPRNG(seed);
      const scenario = idx % SCENARIOS.length;
      const host = createSunwardHost(seed);
      let snap = host.dispatch({
        type: 'START_CITY',
        payload: { scenario, mode: 'sandbox', seed },
      }).snapshot;

      // Lay a legal connected starter network from policyRoute until utilities are served
      for (const action of policyRoute(scenario)) {
        snap = host.dispatch(toSunwardAction(action)).snapshot;
        if (stats(snap.entities.city).served && snap.entities.city.month >= 4) break;
      }

      const startTick = snap.tick;
      const safeBuildOrder: Kind[] = ['road', 'water', 'solar', 'farm', 'shop', 'park'];
      for (let step = 0; step < 65; step++) {
        const city = snap.entities.city;
        if (city.status !== 'active') break;

        if (step % 4 === 0) {
          const tax = prng.nextInt(7, 11);
          snap = host.dispatch({ type: 'SET_TAX', payload: { value: tax } }).snapshot;
        } else if (step % 5 === 4) {
          snap = host.dispatch({ type: 'ADVANCE', payload: {} }).snapshot;
        } else {
          const candidates = safeBuildOrder.filter((k) => validParcels(city, k).length > 0);
          if (candidates.length > 0 && city.cash >= 30) {
            const chosenKind = candidates[prng.nextInt(0, candidates.length - 1)];
            const parcels = validParcels(city, chosenKind);
            const parcel = parcels[prng.nextInt(0, parcels.length - 1)];
            snap = host.dispatch({
              type: 'BUILD',
              payload: { index: parcel, kind: chosenKind },
            }).snapshot;
          } else {
            snap = host.dispatch({ type: 'ADVANCE', payload: {} }).snapshot;
          }
        }

        const nextCity = snap.entities.city;
        const s = stats(nextCity);
        expect(Number.isFinite(nextCity.cash)).toBe(true);
        expect(Number.isFinite(nextCity.population ?? 0)).toBe(true);
        expect(Number.isFinite(nextCity.happiness ?? 50)).toBe(true);
        expect(Number.isFinite(s.score)).toBe(true);
        expect(BUILDINGS.length).toBe(24);
      }

      expect(snap.tick - startTick).toBeGreaterThanOrEqual(60);
    }
  });
});
