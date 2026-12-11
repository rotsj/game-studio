import { describe, expect, it } from 'vitest';
import { computeStateChecksum } from '@nullbound/core';
import {
  machineOffers,
  offers,
  SCENARIOS,
  starter,
  validFactory,
  type Factory,
} from '../src/factory';
import {
  createSimulation,
  restoreSimulation,
  type FactoryAction,
} from '../src/sim/kernel';

function start(scenario = 0): FactoryAction {
  return {
    type: 'START',
    payload: { starter: scenario % 6, scenario, mode: 'campaign' },
  };
}

/** Pick only actions that the player can take in the current factory state. */
function nextAction(factory: Factory): FactoryAction {
  if (factory.drafts > 0) {
    if (factory.bag.length >= SCENARIOS[factory.scenario].capacity)
      return { type: 'SKIP_DRAFT', payload: {} };
    const offer = offers(factory)[0];
    return offer
      ? { type: 'CHOOSE_DRAFT', payload: { id: offer.id } }
      : { type: 'SKIP_DRAFT', payload: {} };
  }
  if (factory.machineCredits > 0) {
    const offer = machineOffers(factory)[0];
    return offer
      ? {
          type: 'ADD_MACHINE',
          payload: {
            id: offer.id,
            ...(factory.machines.length === 4 ? { replace: 0 } : {}),
          },
        }
      : { type: 'SKIP_DRAFT', payload: {} };
  }
  return { type: 'SPIN', payload: {} };
}

function actionLog(seed: number, steps: number): FactoryAction[] {
  const host = createSimulation(seed);
  const actions: FactoryAction[] = [start()];
  host.dispatch(actions[0]);

  for (let step = 0; step < steps; step++) {
    const factory = host.getState().entities;
    if (factory.status !== 'active') {
      const retry = start((step + 1) % 12);
      actions.push(retry);
      host.dispatch(retry);
      continue;
    }
    const action = nextAction(factory);
    actions.push(action);
    host.dispatch(action);
  }
  return actions;
}

describe('lucky-factory @nullbound/core determinism', () => {
  it('replays an action log to byte-identical snapshots and verifies its journal', () => {
    const seed = 130044;
    const actions = actionLog(seed, 72);
    const left = createSimulation(seed);
    const right = createSimulation(seed);
    for (const action of actions) {
      left.dispatch(action);
      right.dispatch(action);
    }

    expect(JSON.stringify(left.getState())).toBe(
      JSON.stringify(right.getState()),
    );
    expect(left.save()).toBe(right.save());
    expect(computeStateChecksum(left.getState())).toBe(
      computeStateChecksum(right.getState()),
    );

    const replay = left.replay(seed, actions, left.getJournal());
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(computeStateChecksum(left.getState()));

    const firstDraft = actions.findIndex(
      (action) => action.type === 'CHOOSE_DRAFT',
    );
    const tampered: FactoryAction[] = actions.map((action, index) =>
      index === firstDraft
        ? { type: 'CHOOSE_DRAFT', payload: { id: 'star-5' } }
        : action,
    );
    expect(left.replay(seed, tampered, left.getJournal()).valid).toBe(false);
  });

  it('continues the random stream through checkpoint load and rewinds across the 64-action boundary', () => {
    const seed = 130045;
    const host = createSimulation(seed);
    const actions = actionLog(seed, 80);
    for (const action of actions.slice(0, 65)) host.dispatch(action);
    const checkpoint = host.save();
    const midpoint = host.getState();
    const restored = restoreSimulation(midpoint.entities, checkpoint);
    expect(restored.getState()).toEqual(midpoint);

    const future = actions.slice(65);
    for (const action of future) {
      expect(restored.dispatch(action)).toEqual(host.dispatch(action));
    }

    const completed = host.getState();
    const completedJournal = host.getJournal();
    expect(completed.tick).toBeGreaterThan(64);
    const rewindSteps = completed.tick - 63;
    const rewound = host.rewind(rewindSteps);
    expect(rewound.tick).toBe(63);
    for (const action of actions.slice(63)) host.dispatch(action);
    expect(host.getState()).toEqual(completed);
    expect(host.getJournal()).toEqual(completedJournal);

    const retried = createSimulation(seed);
    retried.dispatch(start(3));
    const initialRetry = structuredClone(retried.getState().entities);
    while (retried.getState().entities.spins === 0)
      retried.dispatch(nextAction(retried.getState().entities));
    expect(retried.getState().entities.rngState).not.toBe(
      initialRetry.rngState,
    );
    retried.dispatch(start(3));
    expect(retried.getState().entities).toEqual(initialRetry);
  });

  it('falls back to validated legacy state when a checkpoint is corrupt or mismatched', () => {
    const legacy = starter(2, 9001, 7, 'daily');
    delete legacy.rngState;
    const corrupt = restoreSimulation(legacy, '{not a checkpoint');
    expect(corrupt.getState().entities).toMatchObject(legacy);
    expect(corrupt.getState().entities.rngState).toBeTypeOf('number');

    const sameSeed = createSimulation(legacy.seed);
    sameSeed.dispatch(start(1));
    const mismatched = restoreSimulation(legacy, sameSeed.save());
    expect(mismatched.getState().entities).toMatchObject(legacy);

    const checkpoint = sameSeed.save();
    const envelope = JSON.parse(checkpoint) as { checkpoint: string };
    const inner = JSON.parse(envelope.checkpoint) as { checksum: number };
    inner.checksum += 1;
    envelope.checkpoint = JSON.stringify(inner);
    const checksumCorrupt = JSON.stringify(envelope);
    expect(checksumCorrupt).not.toBe(checkpoint);
    expect(() => createSimulation(legacy.seed).load(checksumCorrupt)).toThrow(
      /checksum/i,
    );
    const fallback = restoreSimulation(legacy, checksumCorrupt);
    expect(fallback.getState().entities).toMatchObject(legacy);
  });

  it('records rerolls and removals as immutable replayable state transitions', () => {
    const seed = 130046;
    const host = createSimulation(seed);
    const actions: FactoryAction[] = [
      start(),
      { type: 'REROLL', payload: {} },
      { type: 'REMOVE_SYMBOL', payload: { uid: 0 } },
    ];
    host.dispatch(actions[0]);
    const before = host.getState();
    const expectedBefore = structuredClone(before);
    const rerolled = host.dispatch(actions[1]);
    const removed = host.dispatch(actions[2]);
    expect(host.getState().entities.rerolls).toBe(1);
    expect(host.getState().entities.bag.some((piece) => piece.uid === 0)).toBe(
      false,
    );
    expect(before.entities.rerolls).toBe(0);
    expect(before.entities.bag.some((piece) => piece.uid === 0)).toBe(true);
    expect(before).toEqual(expectedBefore);
    expect(rerolled.events.some((event) => event.type === 'REROLL')).toBe(true);
    expect(removed.events.some((event) => event.type === 'REMOVE_SYMBOL')).toBe(
      true,
    );
    expect(host.replay(seed, actions, host.getJournal()).valid).toBe(true);
  });

  it('uses the fixed 4x3 topology graph with exactly the board-neighbor edges', () => {
    const host = createSimulation(13);
    const topology = host.getState().topology;
    expect(topology.nodes.size).toBe(12);
    for (let index = 0; index < 12; index++) {
      const actual = (topology.adjacency.get(String(index)) ?? [])
        .map(Number)
        .sort((a, b) => a - b);
      const expected = Array.from(
        { length: 12 },
        (_, candidate) => candidate,
      ).filter(
        (candidate) =>
          Math.abs((index % 4) - (candidate % 4)) +
            Math.abs(Math.floor(index / 4) - Math.floor(candidate / 4)) ===
          1,
      );
      expect(actual).toEqual(expected);
    }
  });

  it('keeps 10 seeds progressing through 60 real shifts and all scenario starts valid', () => {
    for (let scenario = 0; scenario < 12; scenario++) {
      const host = createSimulation(700 + scenario);
      host.dispatch(start(scenario));
      expect(validFactory(host.getState().entities)).toBe(true);
    }

    for (let seed = 1; seed <= 10; seed++) {
      const host = createSimulation(seed);
      host.dispatch(start(seed % 12));
      let spins = 0;
      for (let step = 0; step < 500 && spins < 60; step++) {
        const factory = host.getState().entities;
        expect(validFactory(factory)).toBe(true);
        expect(Number.isFinite(factory.cash)).toBe(true);
        expect(
          factory.bag.every(
            (piece) =>
              Number.isFinite(piece.age) && Number.isFinite(piece.stored),
          ),
        ).toBe(true);
        if (factory.status !== 'active') {
          host.dispatch(start((seed + step) % 12));
          continue;
        }
        const action = nextAction(factory);
        const before = host.getState();
        const result = host.dispatch(action);
        expect(result.events.length, action.type).toBeGreaterThan(0);
        expect(result.snapshot).not.toEqual(before);
        if (action.type === 'SPIN') {
          expect(result.snapshot.entities.spins).toBe(factory.spins + 1);
          spins++;
        }
      }
      expect(host.getState().tick).toBeGreaterThanOrEqual(60);
      expect(spins).toBeGreaterThanOrEqual(60);
    }
  });
});

it('matches the original serialized checkpoint at every decision of a seeded run', async () => {
  const { createHash } = await import('node:crypto');
  const host = createSimulation(44);
  const original = [
    '0882c81b8d5ed435',
    'a461e30132993582',
    'ff68de92dc2caecc',
    'a3f01dea8a3552bb',
    '7675cf0e1fe0a67e',
    'c27e93186193d91b',
    '091616bb6b3213bc',
    '47ff6dd591a0c7db',
    'f82cdaa800cf689b',
    'e05caac35cc1832f',
    '9f856b57696c8424',
    '721b34e21263225f',
    '76d97b29374ec9eb',
    '13c6c2638b44a246',
    'c1f36684d4f0b197',
    '660429e9f2b0e69a',
  ];
  original.forEach((checksum, i) => {
    const f = host.getState().entities;
    const action: FactoryAction =
      i === 0
        ? start()
        : f.drafts
          ? { type: 'CHOOSE_DRAFT', payload: { id: offers(f)[0].id } }
          : f.machineCredits
            ? { type: 'ADD_MACHINE', payload: { id: machineOffers(f)[0].id } }
            : { type: 'SPIN', payload: {} };
    host.dispatch(action);
    expect(
      createHash('sha256').update(host.save()).digest('hex').slice(0, 16),
    ).toBe(checksum);
  });
});
