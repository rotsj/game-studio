import { describe, expect, it } from 'vitest';
import { computeStateChecksum, DeterministicPRNG } from '@nullbound/core';
import { fallback, start, type Save } from '../src/rules';
import {
  brineDefinition,
  createBrineHost,
  restoreBrineHost,
  type BrineAction,
} from '../src/sim/kernel';
import { decision } from './policy';

type SavedProgress = Save & { kernel?: string };

const begin = (seed: number, region = seed % 6, mode: 'survey' | 'daily' | 'endless' = 'survey'): BrineAction => ({
  type: 'START',
  payload: { seed, region, commission: region * 8, mode },
});

const finite = (value: unknown): boolean => {
  if (typeof value === 'number') return Number.isFinite(value);
  if (value instanceof Map) return [...value.values()].every(finite);
  return value !== null && typeof value === 'object' ? Object.values(value).every(finite) : true;
};

const saveProgress = (host: ReturnType<typeof createBrineHost>): SavedProgress => ({
  ...structuredClone(host.getState().entities),
  kernel: host.save(),
});

const stateAfterFishDraws = (seed: number) => {
  const random = new DeterministicPRNG(seed);
  for (let draw = 0; draw < 36; draw++) random.nextFloat();
  return random.getState();
};

describe('Brine & Brass nullbound kernel', () => {
  it('replays a fixed action log into byte-identical snapshots and verified journals', () => {
    const seed = 22022;
    const actions: BrineAction[] = [
      begin(seed),
      { type: 'STEER', payload: { position: 0.62, acknowledge: true } },
      { type: 'STEP', payload: { hold: false } },
      { type: 'STEP', payload: { hold: false } },
      { type: 'STEER', payload: { position: 0.38 } },
      { type: 'STEP', payload: { hold: false } },
      { type: 'SURFACE', payload: {} },
      { type: 'STEP', payload: { hold: true } },
      { type: 'SETTINGS', payload: { key: 'sfx', value: false } },
    ];
    const left = createBrineHost(seed);
    const right = createBrineHost(seed);
    for (const action of actions) {
      const previous = left.getState();
      const before = JSON.stringify(previous);
      const first = left.dispatch(action);
      const second = right.dispatch(structuredClone(action));
      expect(JSON.stringify(first.snapshot)).toBe(JSON.stringify(second.snapshot));
      expect(left.save()).toBe(right.save());
      expect(JSON.stringify(previous)).toBe(before);
    }
    expect(left.replay(seed, actions, left.getJournal())).toEqual({
      valid: true,
      finalChecksum: computeStateChecksum(left.getState()),
    });
    const tampered = structuredClone(actions);
    tampered[1] = { type: 'STEER', payload: { position: 0.04, acknowledge: true } };
    expect(createBrineHost(seed).replay(seed, tampered, left.getJournal()).valid).toBe(false);
  });

  it('round-trips an active host checkpoint and continues with the same random stream', () => {
    const seed = 821;
    const original = createBrineHost(seed);
    for (const action of [begin(seed, 4), { type: 'STEP', payload: { hold: false } } as BrineAction])
      original.dispatch(action);
    const restored = restoreBrineHost(saveProgress(original));
    expect(restored.save()).toBe(original.save());
    const continuation: BrineAction[] = [
      { type: 'STEER', payload: { position: 0.72 } },
      { type: 'STEP', payload: { hold: false } },
      { type: 'STEP', payload: { hold: false } },
    ];
    for (const action of continuation) {
      expect(restored.dispatch(action).snapshot).toEqual(original.dispatch(action).snapshot);
    }
    const restarted = original.dispatch({ type: 'RESTART', payload: {} }).snapshot;
    expect(restarted.randomState).toBe(stateAfterFishDraws(seed));
    expect(restored.dispatch({ type: 'RESTART', payload: {} }).snapshot).toEqual(restarted);
  });

  it('records a complete redive voyage and banks the preserved haul exactly once', () => {
    const seed = 2;
    const host = createBrineHost(seed);
    const actions: BrineAction[] = [begin(seed, 0)];
    host.dispatch(actions[0]);
    let turns = 0;
    while (turns++ < 800) {
      const run = host.getState().entities.run!;
      if (run.phase === 'landed' || run.phase === 'lost') break;
      const next = decision(run);
      if (next.drop) {
        const action: BrineAction = { type: 'RELEASE', payload: {} };
        actions.push(action);
        host.dispatch(action);
      }
      const steerAction: BrineAction = { type: 'STEER', payload: { position: next.target, acknowledge: turns === 1 } };
      const stepAction: BrineAction = { type: 'STEP', payload: { hold: next.hold } };
      actions.push(steerAction, stepAction);
      host.dispatch(steerAction);
      host.dispatch(stepAction);
    }
    const landed = host.getState().entities.run!;
    expect(landed.phase).toBe('landed');
    expect(landed.catches.length).toBeGreaterThan(0);
    const haul = structuredClone(landed.catches);
    const hull = landed.integrity;
    const beforeRediveRandom = host.getState().randomState;
    const redive: BrineAction = { type: 'REDIVE', payload: {} };
    actions.push(redive);
    host.dispatch(redive);
    const rediveRun = host.getState().entities.run!;
    expect(rediveRun.catches).toEqual(haul);
    expect(rediveRun.integrity).toBe(hull - 12);
    expect(host.getState().randomState).not.toBe(beforeRediveRandom);
    expect(host.getState().randomState).toBe(stateAfterFishDraws(seed + 7919));

    const surface: BrineAction = { type: 'SURFACE', payload: {} };
    const land: BrineAction = { type: 'STEP', payload: { hold: false } };
    const bank: BrineAction = { type: 'BANK', payload: { day: '2026-12-04' } };
    actions.push(surface, land, bank);
    host.dispatch(surface);
    host.dispatch(land);
    expect(host.getState().entities.run?.phase).toBe('landed');
    const banked = host.dispatch(bank);
    expect(banked.events).toHaveLength(1);
    expect(banked.events[0].type).toBe('BANKED');
    const finalSnapshot = JSON.stringify(host.getState());
    const finalCheckpoint = host.save();
    expect(host.replay(seed, actions, host.getJournal())).toEqual({
      valid: true,
      finalChecksum: computeStateChecksum(host.getState()),
    });
    const mirror = createBrineHost(seed);
    for (const action of actions) mirror.dispatch(structuredClone(action));
    expect(JSON.stringify(mirror.getState())).toBe(finalSnapshot);
    expect(mirror.save()).toBe(finalCheckpoint);
    const earnedProgress = structuredClone(host.getState().entities);
    expect(host.dispatch(bank).events).toEqual([]);
    expect(host.getState().entities).toEqual(earnedProgress);
  }, 15000);

  it('stores the host PRNG state after each 36-draw voyage initialization', () => {
    const seed = 417;
    const host = createBrineHost(seed);
    host.dispatch(begin(seed, 3));
    expect(host.getState().randomState).toBe(stateAfterFishDraws(seed));
    host.dispatch({ type: 'RESTART', payload: {} });
    expect(host.getState().randomState).toBe(stateAfterFishDraws(seed));
  });

  it('rewinds across the host checkpoint boundary and reproduces continuation', () => {
    const seed = 1907;
    const host = createBrineHost(seed);
    host.dispatch(begin(seed, 2));
    const actions: BrineAction[] = [];
    const saves = [host.save()];
    for (let tick = 0; tick < 80; tick++) {
      const action: BrineAction = tick % 3 === 0
        ? { type: 'STEER', payload: { position: 0.15 + (tick % 7) * 0.1 } }
        : { type: 'STEP', payload: { hold: false } };
      actions.push(action);
      host.dispatch(action);
      saves.push(host.save());
    }
    host.rewind(30);
    expect(host.save()).toBe(saves[50]);
    for (let index = 50; index < actions.length; index++) host.dispatch(actions[index]);
    expect(host.save()).toBe(saves[80]);
  });

  it('imports legacy runs and keeps valid progress when optional checkpoints are corrupt or stale', () => {
    const legacy = fallback();
    legacy.credits = 444;
    legacy.run = start(77, 0);
    delete (legacy.run as Partial<typeof legacy.run>).catchCombo;
    delete (legacy.run as Partial<typeof legacy.run>).bestCatchCombo;
    legacy.run.catches = [{ species: 0, weight: 1, damaged: false }];
    legacy.codex = [0, 3];
    const imported = restoreBrineHost(legacy);
    expect(imported.getState().entities).toEqual(legacy);
    expect(imported.getState().tick).toBe(1);

    const corrupt = restoreBrineHost({ ...legacy, kernel: '{not a checkpoint' });
    expect(corrupt.getState().entities).toEqual(legacy);
    const other = createBrineHost(9);
    other.dispatch(begin(9, 5));
    const stale = restoreBrineHost({ ...legacy, kernel: other.save() });
    expect(stale.getState().entities).toEqual(legacy);
    expect(stale.getState().tick).toBe(1);
  });

  it('banks a daily voyage through the host with its supplied date', () => {
    const progress = fallback();
    progress.run = start(32, 0, [], 0, 'daily');
    progress.run.phase = 'landed';
    progress.run.maxDepth = 20;
    progress.run.catches = [{ species: 0, weight: 1, damaged: false, value: 24 }];
    const host = restoreBrineHost(progress);
    host.dispatch({ type: 'BANK', payload: { day: '2026-12-04' } });
    expect(host.getState().entities.stats.daily['2026-12-04']).toBeGreaterThan(0);
    expect(host.getState().entities.run).toBeNull();
  });

  it('completes bounded policy-driven simulations over ten seeds and all six regions without deadlocks', () => {
    expect(brineDefinition.id).toBe('22-brine-and-brass');
    for (let seed = 1; seed <= 10; seed++) {
      for (let region = 0; region < 6; region++) {
        const host = createBrineHost(seed);
        host.dispatch(begin(seed, region));
        let steps = 0;
        while (steps++ < 800) {
          const run = host.getState().entities.run!;
          if (run.phase === 'landed' || run.phase === 'lost') break;
          const next = decision(run);
          if (next.drop) host.dispatch({ type: 'RELEASE', payload: {} });
          host.dispatch({ type: 'STEER', payload: { position: next.target, acknowledge: steps === 1 } });
          host.dispatch({ type: 'STEP', payload: { hold: next.hold } });
          expect(finite(host.getState())).toBe(true);
        }
        const run = host.getState().entities.run!;
        expect(steps, `seed ${seed} region ${region}`).toBeGreaterThanOrEqual(50);
        expect(['landed', 'lost'], `seed ${seed} region ${region}`).toContain(run.phase);
        expect(finite(host.getState())).toBe(true);
      }
    }
  }, 30000);
});
