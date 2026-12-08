import { describe, expect, it } from 'vitest';
import { computeStateChecksum } from '@nullbound/core';
import { adaptedPlan, CairnPhysics, config, fresh, type Trial } from '../src/rules';
import {
  createCairnHost,
  restoreCairnHost,
  type CairnAction,
  type CairnSave,
  type CairnSnapshot,
} from '../src/sim/host';

const serialize = (snapshot: CairnSnapshot) => JSON.stringify(snapshot);

function expectFinite(value: unknown): void {
  if (typeof value === 'number') {
    expect(Number.isFinite(value)).toBe(true);
  } else if (Array.isArray(value)) {
    value.forEach(expectFinite);
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach(expectFinite);
  }
}

type LiveRun = {
  readonly snapshot: CairnSnapshot;
  readonly actions: readonly CairnAction[];
  readonly journal: ReturnType<CairnPhysics['host']['getJournal']>;
};

function playPhysicalPlan(trial: number, seed: number, framesPerDrop = 650): LiveRun {
  const sim = new CairnPhysics(fresh(trial), seed);
  try {
    for (const [x, angle] of adaptedPlan(trial)) {
      if (sim.state.ended) break;
      sim.drop(x, angle);
      for (let frame = 0; frame < framesPerDrop && !sim.state.ended; frame++) sim.step();
    }
    return {
      snapshot: structuredClone(sim.host.getState()),
      actions: sim.host.getJournal().map((entry) => entry.action),
      journal: sim.host.getJournal(),
    };
  } finally {
    sim.dispose();
  }
}

describe('Cairnfall deterministic kernel', () => {
  it('replays an identical seeded physical action log to byte-identical state', () => {
    const first = playPhysicalPlan(4, 8);
    const second = playPhysicalPlan(4, 8);

    expect(serialize(second.snapshot)).toBe(serialize(first.snapshot));
    expect(computeStateChecksum(second.snapshot)).toBe(computeStateChecksum(first.snapshot));

    const host = createCairnHost(8);
    const replay = host.replay(8, first.actions, first.journal);
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(computeStateChecksum(first.snapshot));
  });

  it('restores, rewinds, and detects a changed observation journal', () => {
    const first = playPhysicalPlan(1, 31, 180);
    const pivot = Math.max(1, Math.floor(first.actions.length / 2));
    const host = createCairnHost(31);
    for (const action of first.actions.slice(0, pivot)) host.dispatch(action);

    const checkpoint = host.save();
    const restored = restoreCairnHost(host.getState().entities.trial, checkpoint, 31);
    expect(serialize(restored.getState())).toBe(serialize(host.getState()));

    const remaining = first.actions.slice(pivot);
    for (const action of remaining) {
      expect(serialize(restored.dispatch(action).snapshot)).toBe(
        serialize(host.dispatch(action).snapshot),
      );
    }

    const beforeRewind = structuredClone(host.getState());
    host.rewind(1);
    const replayed = host.dispatch(first.actions.at(-1)!);
    expect(serialize(replayed.snapshot)).toBe(serialize(beforeRewind));

    const tampered = structuredClone(first.actions) as CairnAction[];
    const step = tampered.find((action) => action.type === 'STEP') as
      Extract<CairnAction, { type: 'STEP' }> | undefined;
    expect(step).toBeDefined();
    if (step && step.payload.bodies.length) step.payload.bodies[0].x += 0.125;
    const verified = createCairnHost(31).replay(31, tampered, first.journal);
    expect(verified.valid).toBe(false);
  });

  it('does not mutate prior snapshots when dispatching a new action', () => {
    const host = createCairnHost(12);
    const initial = host.getState();
    const before = serialize(initial);

    host.dispatch({ type: 'START', payload: { trial: 3 } });

    expect(serialize(initial)).toBe(before);
    expect(initial.entities.trial.trial).toBe(1);
    expect(host.getState().entities.trial.trial).toBe(3);
  });

  it('keeps the seed and settled tracking through an application save checkpoint', () => {
    const sim = new CairnPhysics(fresh(1), 91);
    try {
      sim.drop(210, 0);
      for (let frame = 0; frame < 140; frame++) sim.step();
      const saved = sim.save();
      const expected = structuredClone(sim.host.getState());
      const restored = new CairnPhysics(saved);
      try {
        expect(serialize(restored.host.getState())).toBe(serialize(expected));
        expect(restored.host.getState().seed).toBe(91);
        expect(restored.snapshot().bodies[0].id).toBe(saved.bodies[0].id);
      } finally {
        restored.dispose();
      }
    } finally {
      sim.dispose();
    }
  });

  it('imports legacy saves, falls back from damaged checkpoints, and rejects duplicate body ids', () => {
    const live = new CairnPhysics(fresh(1), 19);
    let saved!: CairnSave;
    try {
      live.drop(210, 0);
      for (let frame = 0; frame < 10; frame++) live.step();
      saved = live.save();
    } finally {
      live.dispose();
    }

    const legacy: Trial & { kernel?: string } = structuredClone(saved);
    delete legacy.kernel;
    for (const body of legacy.bodies) delete body.id;
    const imported = new CairnPhysics(legacy, 19);
    try {
      expect(imported.snapshot().bodies[0].id).toBe(1);
      expect(imported.host.getState().seed).toBe(19);
    } finally {
      imported.dispose();
    }

    const damaged = new CairnPhysics({ ...saved, kernel: '{not a checkpoint' }, 19);
    try {
      expect(damaged.snapshot()).toEqual(expect.objectContaining({ bodies: saved.bodies }));
      expect(damaged.host.getState().seed).toBe(19);
    } finally {
      damaged.dispose();
    }

    const duplicate = structuredClone(saved);
    duplicate.bodies.push({ ...duplicate.bodies[0] });
    expect(() => restoreCairnHost(duplicate, undefined, 19)).toThrow('Invalid saved trial');
  });

  it('restarts the active trial without losing unlocked progress or medals', () => {
    const progress = { ...fresh(1), unlocked: 4, medals: [1, 2] };
    const sim = new CairnPhysics(progress, 7);
    try {
      sim.restart(3);
      expect(sim.state).toMatchObject({ trial: 3, unlocked: 4, medals: [1, 2], bodies: [] });
      expect(sim.state.stones).toBe(config(3).stones);
      expect(sim.state.ended).toBeUndefined();
    } finally {
      sim.dispose();
    }
  });

  it('makes terminal loss state a rules no-op for later observations and drops', () => {
    const lost = { ...fresh(1), stones: 0 };
    const host = restoreCairnHost(lost, undefined, 44);
    const loss = host.dispatch({ type: 'STEP', payload: { bodies: [] } });
    expect(loss.snapshot.entities.trial.ended).toBe('lost');
    const terminal = structuredClone(loss.snapshot.entities);
    const afterStep = host.dispatch({ type: 'STEP', payload: { bodies: [] } });
    const afterDrop = host.dispatch({
      type: 'DROP',
      payload: {
        body: { x: 210, y: 100, a: 0, vx: 0, vy: 0, av: 0, w: 112, h: 30, shape: 'slab' },
      },
    });
    expect(afterStep.snapshot.entities).toEqual(terminal);
    expect(afterDrop.snapshot.entities).toEqual(terminal);
  });

  it('finishes stable authored routes across seeds without deadlocks or non-finite snapshots', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const trial = ((seed - 1) % 10) + 1;
      const result = playPhysicalPlan(trial, seed);
      const state = result.snapshot.entities.trial;

      expect(result.actions.length).toBeGreaterThanOrEqual(50);
      expect(state.ended, `seed ${seed}, ${config(trial).title}`).toBe('won');
      expectFinite(result.snapshot);
    }
  }, 30000);
});
