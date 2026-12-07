import { describe, expect, it } from 'vitest';
import { DeterministicPRNG, computeStateChecksum } from '@nullbound/core';
import {
  createSimulation,
  restoreSimulation,
  validSimulationSave,
  type KilnAction,
} from '../src/sim';
import { act, fresh, select, stages, valid, marksFor, type Action } from '../src/sim/rules';

const start = (stage: number): KilnAction => ({ type: 'START', payload: { stage } });
const choose = (id: number): KilnAction => ({ type: 'SELECT', payload: { id } });
const perform = (action: Action): KilnAction => ({ type: 'ACT', payload: { action } });

const opening: readonly KilnAction[] = [
  start(0),
  choose(0),
  choose(1),
  perform('fire'),
  choose(2),
  choose(3),
  perform('fire'),
];

function play(seed: number, actions: readonly KilnAction[]) {
  const host = createSimulation(seed);
  for (const action of actions) host.dispatch(action);
  return host;
}

// Existing three-mark campaign routes, independent of the migrated host.
const routes: (number[] | 'stoke' | 'vent')[][] = [
  [
    [0, 1],
    [2, 3],
  ],
  [
    [0, 1],
    [2, 3],
  ],
  [[0, 1, 2]],
  ['vent', 'vent', [0, 1], [2, 3], [4, 5]],
  ['stoke', [0, 1], 'stoke', [2, 3], 'stoke', [4, 5]],
  ['vent', [0, 1], [2, 3], [4, 5]],
  ['stoke', 'vent', [4, 5], [0, 1], [2, 3]],
  [[0, 1], 'stoke', [2, 3], 'stoke', [4, 5]],
  ['stoke', 'stoke', 'stoke', 'vent', [0, 1, 2], [3, 4], [5]],
  ['stoke', [0, 1], 'stoke', [2, 3], 'stoke', [4, 5]],
  ['vent', 'vent', [0, 1], [2, 3], [4, 5]],
  ['stoke', 'stoke', 'stoke', 'vent', [0, 1, 2], [3, 4], [5]],
];
const authoredRoutes = routes.map((route, stage) => [
  start(stage),
  ...route.flatMap((step) =>
    Array.isArray(step) ? [...step.map(choose), perform('fire')] : [perform(step)],
  ),
]);
const seeds = [0, 1, 7, 42, 99, 303, 65535, 0x7fffffff, 0x80000000, 0xffffffff];

describe('Kilnkeeper nullbound simulation', () => {
  it('replays an action log to byte-identical snapshots and detects tampering', () => {
    const first = play(91, opening);
    const second = play(91, opening);
    expect(JSON.stringify(first.getState())).toBe(JSON.stringify(second.getState()));
    expect(first.save()).toBe(second.save());
    expect(first.getJournal()).toEqual(second.getJournal());
    expect(first.replay(91, opening, first.getJournal())).toEqual({
      valid: true,
      finalChecksum: computeStateChecksum(first.getState()),
    });

    const altered = [...opening];
    altered[2] = choose(2);
    expect(first.replay(91, altered, first.getJournal()).valid).toBe(false);
  });

  it('continues saved checkpoints and rewinds across the 64-step checkpoint boundary', () => {
    const actions = Array.from({ length: 70 }, (_, index) => choose(index % 2));
    const host = play(303, actions);
    const saved = host.save();
    const restored = restoreSimulation(host.getState().entities, saved);
    expect(validSimulationSave(saved, host.getState().entities)).toBe(true);
    expect(JSON.stringify(restored.getState())).toBe(JSON.stringify(host.getState()));

    const next = perform('stoke');
    expect(JSON.stringify(restored.dispatch(next).snapshot)).toBe(
      JSON.stringify(host.dispatch(next).snapshot),
    );

    const rewindable = play(303, actions);
    expect(rewindable.rewind(4)).toEqual(play(303, actions.slice(0, 66)).getState());
    for (const action of actions.slice(66)) rewindable.dispatch(action);
    expect(rewindable.save()).toBe(saved);
    const expected = play(303, actions.slice(0, 5)).getState();
    expect(JSON.stringify(rewindable.rewind(65))).toBe(JSON.stringify(expected));
    expect(rewindable.getJournal()).toHaveLength(5);
    for (const action of actions.slice(5)) rewindable.dispatch(action);
    expect(rewindable.save()).toBe(saved);
  });

  it('imports valid legacy saves and rejects mismatched or malformed checkpoints', () => {
    const legacy = select(act(select(select(fresh(), 0), 1), 'fire'), 2);
    const imported = restoreSimulation(legacy);
    expect(imported.getState().entities).toEqual(legacy);
    expect(imported.getState().tick).toBe(1);
    const restored = restoreSimulation(legacy, imported.save());
    for (const host of [imported, restored]) {
      host.dispatch(choose(3));
      host.dispatch(perform('fire'));
      expect(host.getState().entities).toMatchObject({ status: 'won', score: 19, bonus: 6 });
    }
    expect(imported.save()).toBe(restored.save());
    expect(legacy).toMatchObject({ status: 'playing', score: 9, selected: [2] });
    expect(() => restoreSimulation({ ...legacy, heat: Number.NaN })).toThrow('Invalid kiln state');

    const checkpoint = play(42, opening).save();
    expect(validSimulationSave(checkpoint, fresh())).toBe(false);
    expect(validSimulationSave('{not a checkpoint', fresh())).toBe(false);
  });

  it('advances 60 legal turns for each of 10 seeds without invalid states or deadlocks', () => {
    for (const seed of seeds) {
      const host = createSimulation(seed);
      const inputs = new DeterministicPRNG(seed);
      const log: KilnAction[] = [];
      const dispatch = (action: KilnAction) => {
        log.push(action);
        return host.dispatch(action).snapshot;
      };
      for (let turns = 0; turns < 60; turns++) {
        let state = host.getState().entities;
        if (state.status !== 'playing') {
          dispatch(start((state.stage + 1) % stages.length));
          state = host.getState().entities;
        }
        const legal: Action[] = ['fire'];
        if (state.heat > 0) legal.push('vent');
        if (state.heat < 9) legal.push('stoke');
        const action = legal[inputs.nextInt(0, legal.length - 1)];
        if (action === 'fire') {
          const remaining = [...state.remaining];
          const count = inputs.nextInt(1, Math.min(3, remaining.length));
          for (let i = 0; i < count; i++) {
            const [id] = remaining.splice(inputs.nextInt(0, remaining.length - 1), 1);
            dispatch(choose(id));
          }
        }
        const before = JSON.stringify(host.getState());
        const previous = host.getState();
        const snapshot = dispatch(perform(action));
        expect(JSON.stringify(previous)).toBe(before);
        expect(valid(snapshot.entities)).toBe(true);
        expect(snapshot.entities.turn).toBe(state.turn + 1);
        expect(snapshot.entities.moves).toBe(state.moves - 1);
        expect(snapshot.flags.rngState).toBe(new DeterministicPRNG(seed).getState());
      }
      expect(host.replay(seed, log, host.getJournal()).valid).toBe(true);
      expect(JSON.stringify(play(seed, log).getState())).toBe(JSON.stringify(host.getState()));
    }
  });

  it('replays every authored winning route through the host across deterministic seeds', () => {
    expect(authoredRoutes).toHaveLength(stages.length);
    for (const seed of seeds) {
      for (const [stage, route] of authoredRoutes.entries()) {
        const host = play(seed, route);
        expect(host.getState().entities.status, stages[stage].name).toBe('won');
        expect(marksFor(host.getState().entities), stages[stage].name).toBe(3);
        expect(valid(host.getState().entities), stages[stage].name).toBe(true);
        expect(host.replay(seed, route, host.getJournal()).valid, stages[stage].name).toBe(true);
      }
    }
  });
});
