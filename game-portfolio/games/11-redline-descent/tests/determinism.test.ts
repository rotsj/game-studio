import { describe, expect, it } from 'vitest';
import { computeStateChecksum } from '@nullbound/core';
import { createRedlineHost, pilotAction, valid, type RedlineAction } from '../src/game';

function buildActionLog(seed: number, steps: number): RedlineAction[] {
  const host = createRedlineHost(seed);
  const actions: RedlineAction[] = [
    { type: 'START', payload: { seed, suit: 'brake', mode: 'campaign' } },
  ];
  host.dispatch(actions[0]);

  for (let i = 0; i < steps; i++) {
    const run = host.getState().entities.run;
    if (run.status === 'won' || run.status === 'lost') break;
    if (run.status === 'draft') {
      const action: RedlineAction = {
        type: 'DRAFT',
        payload: { choice: run.pending[0] },
      };
      actions.push(action);
      host.dispatch(action);
      continue;
    }
    const pilot = pilotAction(run);
    const action: RedlineAction = {
      type: 'STEP',
      payload: { intent: pilot.intent, fire: pilot.fire },
    };
    actions.push(action);
    host.dispatch(action);
  }

  return actions;
}

describe('redline-descent @nullbound/core determinism', () => {
  it('produces byte-for-byte identical snapshots and verified replay for identical (seed, actionLog)', () => {
    const seed = 83491;
    const actions = buildActionLog(seed, 80);

    const hostA = createRedlineHost(seed);
    const hostB = createRedlineHost(seed);

    for (const action of actions) {
      hostA.dispatch(action);
      hostB.dispatch(action);
    }

    const snapA = hostA.getState();
    const snapB = hostB.getState();

    expect(JSON.stringify(snapA)).toBe(JSON.stringify(snapB));
    expect(computeStateChecksum(snapA)).toBe(computeStateChecksum(snapB));

    const verification = hostA.replay(seed, actions, hostA.getJournal());
    expect(verification.valid).toBe(true);
    expect(verification.finalChecksum).toBe(computeStateChecksum(snapA));

    const tampered: RedlineAction[] = [
      actions[0],
      { type: 'STEP', payload: { intent: 1, fire: true } },
      ...actions.slice(2),
    ];
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('persists and restores snapshots and PRNG stream across save/load and rewind', () => {
    const seed = 4242;
    const host = createRedlineHost(seed);
    host.dispatch({ type: 'START', payload: { seed, suit: 'scout', mode: 'daily' } });

    const preActions: RedlineAction[] = [];
    for (let i = 0; i < 20; i++) {
      const pilot = pilotAction(host.getState().entities.run);
      const action: RedlineAction = {
        type: 'STEP',
        payload: { intent: pilot.intent, fire: pilot.fire },
      };
      preActions.push(action);
      host.dispatch(action);
    }

    const checkpoint = host.save();
    const midSnapshot = host.getState();

    const restored = createRedlineHost(seed);
    expect(restored.load(checkpoint)).toEqual(midSnapshot);

    const followUp: RedlineAction = { type: 'STEP', payload: { intent: -1, fire: true } };
    const nextA = host.dispatch(followUp);
    const nextB = restored.dispatch(followUp);
    expect(JSON.stringify(nextA.snapshot)).toBe(JSON.stringify(nextB.snapshot));

    expect(host.rewind(1)).toEqual(midSnapshot);
    const replayedAfterRewind = host.dispatch(followUp);
    expect(JSON.stringify(replayedAfterRewind.snapshot)).toBe(JSON.stringify(nextA.snapshot));
  });

  it('runs 10 distinct seeds for 60+ steps through EngineHost with zero deadlocks or NaN values', () => {
    const seeds = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010];

    for (const seed of seeds) {
      const host = createRedlineHost(seed);
      const startAction: RedlineAction = {
        type: 'START',
        payload: { seed, suit: 'brake', mode: 'campaign' },
      };
      host.dispatch(startAction);

      let steps = 0;
      while (steps < 70) {
        const run = host.getState().entities.run;
        expect(valid(run)).toBe(true);
        expect(Number.isFinite(run.x)).toBe(true);
        expect(Number.isFinite(run.y)).toBe(true);
        expect(Number.isFinite(run.hp)).toBe(true);
        expect(Number.isFinite(run.gems)).toBe(true);

        if (run.status === 'won' || run.status === 'lost') break;
        if (run.status === 'draft') {
          if (!run.serviced && run.gems >= 6 && run.hp < run.maxHp) {
            host.dispatch({ type: 'SERVICE', payload: { choice: 'repair' } });
          }
          host.dispatch({ type: 'DRAFT', payload: { choice: run.pending[0] } });
        } else {
          const pilot = pilotAction(run);
          host.dispatch({ type: 'STEP', payload: { intent: pilot.intent, fire: pilot.fire } });
        }
        steps++;
      }

      expect(steps).toBeGreaterThanOrEqual(60);
      expect(host.getState().tick).toBeGreaterThan(0);
    }
  });
});

it('preserves the first landing after restoring a legacy run without an engine journal', () => {
  for (const mode of ['campaign', 'daily', 'endless'] as const) {
    const host = createRedlineHost(83491);
    host.dispatch({ type: 'START', payload: { seed: 83491, suit: 'brake', mode } });
    const shot = host.dispatch({ type: 'STEP', payload: { intent: 0, fire: true } }).snapshot
      .entities.run;
    expect(shot.kills).toBe(1);
    const restored = createRedlineHost(83491);
    restored.dispatch({ type: 'RESTORE', payload: { run: JSON.parse(JSON.stringify(shot)) } });
    let landings = 0;
    for (let i = 0; i < 30 && !landings; i++) {
      const action: RedlineAction = { type: 'STEP', payload: { intent: 0, fire: false } };
      const next = restored.dispatch(action).snapshot.entities.run;
      expect(next).toEqual(host.dispatch(action).snapshot.entities.run);
      landings = next.landings;
    }
    expect(landings).toBe(1);
  }
});
