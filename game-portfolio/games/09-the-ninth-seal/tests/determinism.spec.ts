import { describe, expect, it } from 'vitest';
import { DeterministicPRNG, computeStateChecksum } from '@nullbound/core';
import {
  createSimulation,
  restoreSimulation,
  validSimulationSave,
  type SealAction,
} from '../src/sim';
import { cases, fresh, inspect, deduce, valid } from '../src/sim/cases';

const start = (best = 0, unlocked = 0): SealAction => ({
  type: 'START',
  payload: { best, unlocked },
});
const selectCase = (caseIndex: number, best = 0, unlocked = 11): SealAction => ({
  type: 'SELECT_CASE',
  payload: { caseIndex, best, unlocked },
});
const inspectClue = (id: string): SealAction => ({ type: 'INSPECT', payload: { id } });
const makeDeduction = (componentId: string, answer: string): SealAction => ({
  type: 'DEDUCE',
  payload: { componentId, answer },
});
const bankStake = (): SealAction => ({ type: 'BANK', payload: {} });
const riskWager = (): SealAction => ({ type: 'TOGGLE_RISK', payload: {} });
const reopenDossier = (): SealAction => ({ type: 'REOPEN', payload: {} });

const openingLog: readonly SealAction[] = [
  start(0, 0),
  ...cases[0].clues.map((c) => inspectClue(c.id)),
  makeDeduction(cases[0].components[0].id, cases[0].components[0].answer),
  riskWager(),
  makeDeduction(cases[0].components[1].id, cases[0].components[1].answer),
  bankStake(),
  makeDeduction(cases[0].components[2].id, cases[0].components[2].answer),
];

function play(seed: number, actions: readonly SealAction[]) {
  const host = createSimulation(seed);
  for (const action of actions) host.dispatch(action);
  return host;
}

const seeds = [0, 1, 7, 42, 99, 303, 65535, 0x7fffffff, 0x80000000, 0xffffffff];

describe('The Ninth Seal nullbound simulation', () => {
  it('replays an action log to byte-identical snapshots and detects tampering', () => {
    const first = play(1926, openingLog);
    const second = play(1926, openingLog);

    expect(JSON.stringify(first.getState())).toBe(JSON.stringify(second.getState()));
    expect(first.save()).toBe(second.save());
    expect(first.getJournal()).toEqual(second.getJournal());
    expect(first.replay(1926, openingLog, first.getJournal())).toEqual({
      valid: true,
      finalChecksum: computeStateChecksum(first.getState()),
    });

    const tampered = [...openingLog];
    tampered[tampered.length - 2] = riskWager();
    expect(first.replay(1926, tampered, first.getJournal()).valid).toBe(false);
  });

  it('persists checkpoints and rewinds deterministically across the 64-step boundary', () => {
    const actions: SealAction[] = [
      start(0, 0),
      ...Array.from({ length: 70 }, (_, i) =>
        i % 2 === 0 ? riskWager() : inspectClue(cases[0].clues[i % cases[0].clues.length].id),
      ),
    ];
    const host = play(303, actions);
    const saved = host.save();
    const restored = restoreSimulation(host.getState().entities, saved);
    expect(validSimulationSave(saved, host.getState().entities)).toBe(true);
    expect(JSON.stringify(restored.getState())).toBe(JSON.stringify(host.getState()));

    const next = makeDeduction(cases[0].components[0].id, cases[0].components[0].answer);
    expect(JSON.stringify(restored.dispatch(next).snapshot)).toBe(
      JSON.stringify(host.dispatch(next).snapshot),
    );

    const rewindable = play(303, actions);
    expect(rewindable.rewind(4)).toEqual(play(303, actions.slice(0, -4)).getState());
    for (const action of actions.slice(-4)) rewindable.dispatch(action);
    expect(rewindable.save()).toBe(saved);

    const expected = play(303, actions.slice(0, 5)).getState();
    expect(JSON.stringify(rewindable.rewind(actions.length - 5))).toBe(JSON.stringify(expected));
    expect(rewindable.getJournal()).toHaveLength(5);
    for (const action of actions.slice(5)) rewindable.dispatch(action);
    expect(rewindable.save()).toBe(saved);
  });

  it('imports valid legacy saves and rejects mismatched or malformed checkpoints', () => {
    let legacy = { ...fresh(45, 3), started: true };
    for (const id of cases[0].components[0].evidence) legacy = inspect(legacy, id);
    legacy = deduce(legacy, cases[0].components[0].id, cases[0].components[0].answer);

    const imported = restoreSimulation(legacy);
    expect(imported.getState().entities).toEqual(legacy);
    expect(imported.getState().tick).toBe(1);

    const restored = restoreSimulation(legacy, imported.save());
    for (const host of [imported, restored]) {
      for (const id of cases[0].components[1].evidence) host.dispatch(inspectClue(id));
      host.dispatch(makeDeduction(cases[0].components[1].id, cases[0].components[1].answer));
      host.dispatch(bankStake());
      expect(host.getState().entities).toMatchObject({
        score: 300,
        stake: 0,
        chain: 0,
      });
    }
    expect(imported.save()).toBe(restored.save());
    expect(() => restoreSimulation({ ...legacy, score: Number.NaN })).toThrow(
      'Invalid archive state.',
    );

    const checkpoint = play(42, openingLog).save();
    expect(validSimulationSave(checkpoint, fresh())).toBe(false);
    expect(validSimulationSave('{not valid json', fresh())).toBe(false);
  });

  it('completes the full 12-dossier campaign deterministically through EngineHost', () => {
    const campaignLog: SealAction[] = [start(0, 0)];
    for (const dossier of cases) {
      for (const clue of dossier.clues) campaignLog.push(inspectClue(clue.id));
      for (const component of dossier.components) {
        campaignLog.push(makeDeduction(component.id, component.answer));
      }
    }

    const host = play(9, campaignLog);
    const finalState = host.getState().entities;
    expect(finalState.ended).toBe(true);
    expect(finalState.failed).toBe(false);
    expect(finalState.solved).toBe(12);
    expect(finalState.best).toBe(100);
    expect(valid(finalState)).toBe(true);
    expect(host.replay(9, campaignLog, host.getJournal()).valid).toBe(true);
  });

  it('remains deadlock-free and valid across 10 seeds and 60+ scripted steps per seed', () => {
    for (const seed of seeds) {
      const prng = new DeterministicPRNG(seed);
      const actions: SealAction[] = [
        prng.nextInt(0, 1) === 0 ? start(0, 11) : selectCase(prng.nextInt(0, 11), 0, 11),
      ];

      for (let step = 0; step < 65; step++) {
        const roll = prng.nextInt(0, 9);
        if (roll <= 4) {
          const clue = cases[0].clues[prng.nextInt(0, cases[0].clues.length - 1)];
          actions.push(inspectClue(clue.id));
        } else if (roll === 5) {
          actions.push(riskWager());
        } else if (roll === 6) {
          actions.push(bankStake());
        } else if (roll === 7) {
          const comp = cases[0].components[prng.nextInt(0, cases[0].components.length - 1)];
          const choice = comp.choices[prng.nextInt(0, comp.choices.length - 1)];
          actions.push(makeDeduction(comp.id, choice));
        } else if (roll === 8) {
          actions.push(reopenDossier());
        } else {
          actions.push(selectCase(prng.nextInt(0, cases.length - 1), 0, 11));
        }
      }

      const first = play(seed, actions);
      const second = play(seed, actions);
      const snapshot = first.getState();

      expect(JSON.stringify(snapshot)).toBe(JSON.stringify(second.getState()));
      expect(valid(snapshot.entities)).toBe(true);
      expect(Number.isNaN(snapshot.entities.score)).toBe(false);
      expect(Number.isNaN(snapshot.entities.stake)).toBe(false);
      expect(first.replay(seed, actions, first.getJournal()).valid).toBe(true);
    }
  });
});
