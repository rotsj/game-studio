import { describe, expect, it } from 'vitest';
import { computeStateChecksum } from '@nullbound/core';
import { create, legalActions, validState } from '../src/rules';
import { dailyShifts, daySeed } from '../src/session';
import {
  createSaffronHost,
  tryLoadSaffronHost,
  type SaffronAction,
} from '../src/sim/kernel';
import { chooseAction } from './helpers/policy';

function recordScriptedRun(seed: number, shiftNumber: number, steps: number) {
  const host = createSaffronHost(seed);
  const actions: SaffronAction[] = [
    {
      type: 'START_SHIFT',
      payload: { shiftNumber, seed, loadout: ['warming', 'sharp'], mode: 'career' },
    },
  ];
  host.dispatch(actions[0]);

  for (let i = 0; i < steps; i++) {
    const state = host.getState().entities;
    if (state.status !== 'playing') break;
    const nextAction: SaffronAction = { type: 'ACT', payload: { action: chooseAction(state) } };
    actions.push(nextAction);
    host.dispatch(nextAction);
  }

  return { host, actions, finalSnapshot: host.getState() };
}

describe('Saffron Shift @nullbound/core determinism', () => {
  it('produces byte-identical snapshots and checksums on identical seed and action log', () => {
    const runA = recordScriptedRun(20261204, 7, 30);
    const runB = recordScriptedRun(20261204, 7, 30);

    expect(JSON.stringify(runA.finalSnapshot)).toBe(JSON.stringify(runB.finalSnapshot));
    expect(computeStateChecksum(runA.finalSnapshot)).toBe(
      computeStateChecksum(runB.finalSnapshot),
    );

    const replay = runA.host.replay(20261204, runA.actions, runA.host.getJournal());
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(computeStateChecksum(runA.finalSnapshot));

    const tampered: SaffronAction[] = [
      runA.actions[0],
      { type: 'ACT', payload: { action: { type: 'wait' } } },
      ...runA.actions.slice(2),
    ];
    expect(runA.host.replay(20261204, tampered, runA.host.getJournal()).valid).toBe(false);
  });

  it('persists and restores checkpoints via save/load and falls back cleanly on corrupt data', () => {
    const host = createSaffronHost(909);
    host.dispatch({
      type: 'START_SHIFT',
      payload: { shiftNumber: 12, seed: 909, loadout: ['bell'], mode: 'career' },
    });
    for (let i = 0; i < 8; i++) {
      const s = host.getState().entities;
      host.dispatch({ type: 'ACT', payload: { action: chooseAction(s) } });
    }

    const saved = host.save();
    const restored = tryLoadSaffronHost(saved, host.getState().entities);
    expect(computeStateChecksum(restored.getState())).toBe(computeStateChecksum(host.getState()));

    const nextAct: SaffronAction = {
      type: 'ACT',
      payload: { action: chooseAction(host.getState().entities) },
    };
    const a = host.dispatch(nextAct);
    const b = restored.dispatch(nextAct);
    expect(JSON.stringify(a.snapshot)).toBe(JSON.stringify(b.snapshot));

    const corruptRestored = tryLoadSaffronHost('{"corrupt":true}', host.getState().entities);
    expect(corruptRestored.getState().entities).toEqual(host.getState().entities);
  });

  it('supports deterministic rewind across the 64-tick checkpoint boundary', () => {
    const host = createSaffronHost(4242);
    let shift = 1;
    host.dispatch({
      type: 'START_SHIFT',
      payload: { shiftNumber: shift, seed: 4242 + shift, loadout: [], mode: 'career' },
    });

    for (let step = 0; step < 66; step++) {
      const current = host.getState().entities;
      if (current.status !== 'playing') {
        shift = (shift % 48) + 1;
        host.dispatch({
          type: 'START_SHIFT',
          payload: { shiftNumber: shift, seed: 4242 + shift, loadout: [], mode: 'career' },
        });
      } else {
        host.dispatch({ type: 'ACT', payload: { action: chooseAction(current) } });
      }
    }

    expect(host.getState().tick).toBeGreaterThanOrEqual(66);
    const beforeLast = host.getState();
    const lastAction: SaffronAction = { type: 'ACT', payload: { action: { type: 'wait' } } };
    const afterLast = host.dispatch(lastAction);

    const rewound = host.rewind(1);
    expect(computeStateChecksum(rewound)).toBe(computeStateChecksum(beforeLast));

    const replayedLast = host.dispatch(lastAction);
    expect(computeStateChecksum(replayedLast.snapshot)).toBe(
      computeStateChecksum(afterLast.snapshot),
    );
  });

  it('generates deterministic daily shifts and balanced station orders', () => {
    const shiftsA = dailyShifts('2026-12-04');
    const shiftsB = dailyShifts('2026-12-04');
    const shiftsC = dailyShifts('2026-12-05');

    expect(shiftsA).toEqual(shiftsB);
    expect(new Set(shiftsA).size).toBe(3);
    expect(shiftsA.every((id) => id >= 0 && id < 48)).toBe(true);
    expect(shiftsA).not.toEqual(shiftsC);
    expect(daySeed('2026-12-04')).not.toBe(daySeed('2026-12-05'));

    const state = create(15, 777);
    expect(validState(state)).toBe(true);
    expect(legalActions(state).length).toBeGreaterThan(0);
  });

  it('survives 10 distinct seeds × 55+ steps without deadlocks, NaNs, or exceptions', () => {
    const seeds = [1, 17, 99, 256, 1024, 4099, 12345, 54321, 98765, 20261204];

    for (const [idx, seed] of seeds.entries()) {
      const host = createSaffronHost(seed);
      const mode = idx % 2 === 0 ? 'career' : 'endless';
      let shift = (idx % 48) + 1;

      host.dispatch({
        type: 'START_SHIFT',
        payload: { shiftNumber: shift, seed, loadout: [], mode },
      });

      let steps = 0;
      while (steps < 55) {
        const s = host.getState().entities;
        expect(validState(s)).toBe(true);
        expect(Number.isNaN(s.score)).toBe(false);
        expect(Number.isNaN(s.turn)).toBe(false);

        if (s.status !== 'playing') {
          shift = (shift % 48) + 1;
          host.dispatch({
            type: 'START_SHIFT',
            payload: { shiftNumber: shift, seed: seed + steps + 1, loadout: [], mode },
          });
        } else {
          const legal = legalActions(s);
          expect(legal.length).toBeGreaterThan(0);
          host.dispatch({ type: 'ACT', payload: { action: chooseAction(s) } });
        }
        steps++;
      }

      expect(host.getState().tick).toBeGreaterThanOrEqual(55);
    }
  });
});
