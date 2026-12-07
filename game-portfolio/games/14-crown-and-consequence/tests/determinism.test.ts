import { describe, expect, it } from 'vitest';
import { TRAITS } from '../src/content';
import { policy, validDynasty, validReign } from '../src/rules';
import { computeStateChecksum, createCrownHost, type CrownAction } from '../src/sim/kernel';

function runPolicySequence(seed: number, steps: number) {
  const host = createCrownHost();
  const initial = host.boot(seed);
  const actions: CrownAction[] = [
    { type: 'START_REIGN', payload: { mode: 'campaign', trait: 'listener', era: 0 } },
  ];
  host.dispatch(actions[0]);

  for (let i = 0; i < steps; i++) {
    const reign = host.getState().entities.reign;
    if (reign.status === 'won') {
      const action: CrownAction = {
        type: 'CHOOSE_LEGACY',
        payload: { endingId: reign.ending ?? 'unfinished-city' },
      };
      actions.push(action);
      host.dispatch(action);
      break;
    }
    if (reign.status === 'dead' || reign.status === 'era') {
      const trait = TRAITS[(reign.era + reign.ruler) % TRAITS.length].id;
      const action: CrownAction = { type: 'ADVANCE', payload: { trait } };
      actions.push(action);
      host.dispatch(action);
      continue;
    }
    const action: CrownAction = { type: 'CHOOSE', payload: { side: policy(reign) } };
    actions.push(action);
    host.dispatch(action);
  }

  return { host, initial, actions };
}

describe('Crown & Consequence nullbound determinism', () => {
  it('replays identical (seed, actionLog) sequences to byte-identical snapshots and checksums', () => {
    const { host: firstHost, initial, actions } = runPolicySequence(1407, 65);
    const firstSnapshot = firstHost.getState();

    const secondHost = createCrownHost();
    secondHost.boot(initial.seed);
    for (const action of actions) {
      secondHost.dispatch(action);
    }
    const secondSnapshot = secondHost.getState();

    expect(JSON.stringify(secondSnapshot)).toBe(JSON.stringify(firstSnapshot));
    expect(computeStateChecksum(secondSnapshot)).toBe(computeStateChecksum(firstSnapshot));

    const verified = secondHost.replay(initial.seed, actions, firstHost.getJournal());
    expect(verified.valid).toBe(true);
    expect(verified.finalChecksum).toBe(computeStateChecksum(firstSnapshot));

    const tampered: CrownAction[] = actions.map((action, idx) =>
      idx === 1 && action.type === 'CHOOSE'
        ? { type: 'CHOOSE', payload: { side: action.payload.side === 'left' ? 'right' : 'left' } }
        : action,
    );
    expect(secondHost.replay(initial.seed, tampered, firstHost.getJournal()).valid).toBe(false);
  });

  it('persists and restores snapshots + PRNG stream via save/load and rewind', () => {
    const host = createCrownHost();
    host.boot(9911);
    host.dispatch({ type: 'START_REIGN', payload: { mode: 'campaign', trait: 'steward', era: 0 } });
    for (let i = 0; i < 12; i++) {
      const reign = host.getState().entities.reign;
      if (reign.status !== 'court') break;
      host.dispatch({ type: 'CHOOSE', payload: { side: policy(reign) } });
    }

    const checkpoint = host.save();
    const restored = createCrownHost();
    const loadedSnapshot = restored.load(checkpoint);
    expect(loadedSnapshot).toEqual(host.getState());

    const nextSide = policy(host.getState().entities.reign);
    const nextAction: CrownAction = { type: 'CHOOSE', payload: { side: nextSide } };
    const originalNext = host.dispatch(nextAction);
    const restoredNext = restored.dispatch(nextAction);

    expect(JSON.stringify(restoredNext.snapshot)).toBe(JSON.stringify(originalNext.snapshot));
    expect(computeStateChecksum(restoredNext.snapshot)).toBe(
      computeStateChecksum(originalNext.snapshot),
    );

    const rewound = host.rewind(1);
    expect(rewound).toEqual(loadedSnapshot);
    const replayedAfterRewind = host.dispatch(nextAction);
    expect(JSON.stringify(replayedAfterRewind.snapshot)).toBe(JSON.stringify(originalNext.snapshot));
  });

  it('hydrates legacy Reign saves without a kernel checkpoint', () => {
    const { host } = runPolicySequence(5512, 10);
    const legacyReign = structuredClone(host.getState().entities.reign);
    const legacyDynasty = structuredClone(host.getState().entities.dynasty);

    const hydratedHost = createCrownHost();
    hydratedHost.boot(legacyReign.seed);
    const hydrated = hydratedHost.dispatch({
      type: 'HYDRATE_REIGN',
      payload: { reign: legacyReign, dynasty: legacyDynasty },
    });

    expect(hydrated.snapshot.entities.reign).toEqual(legacyReign);
    expect(hydrated.snapshot.entities.dynasty).toEqual(legacyDynasty);
    expect(validReign(hydrated.snapshot.entities.reign)).toBe(true);
    expect(validDynasty(hydrated.snapshot.entities.dynasty)).toBe(true);
  });

  it('completes 60+ turns across 10 distinct seeds with zero deadlocks or NaN values', () => {
    const seeds = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010];
    for (const seed of seeds) {
      const { host } = runPolicySequence(seed, 65);
      const { reign, dynasty } = host.getState().entities;
      expect(validReign(reign)).toBe(true);
      expect(validDynasty(dynasty)).toBe(true);
      expect(reign.choices).toBeGreaterThanOrEqual(40);
      expect(reign.resources.every((n) => Number.isFinite(n))).toBe(true);
    }
  });
});
