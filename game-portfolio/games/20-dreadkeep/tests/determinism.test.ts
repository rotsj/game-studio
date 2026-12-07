import { describe, expect, it } from 'vitest';
import { computeStateChecksum } from '@nullbound/core';
import { STAGES, stageFor } from '../src/content';
import {
  createDreadkeepHost,
  verifyCastleTopology,
  type DreadkeepAction,
} from '../src/kernel';
import { createRun, freshCareer } from '../src/rules';

function assertFiniteRunState(run: NonNullable<ReturnType<typeof createDreadkeepHost>['getState']>['entities']['run']) {
  expect(run).not.toBeNull();
  if (!run) return;
  expect(Number.isFinite(run.fear)).toBe(true);
  expect(Number.isFinite(run.time)).toBe(true);
  expect(Number.isNaN(run.fear)).toBe(false);
  expect(Number.isNaN(run.time)).toBe(false);
  for (const h of run.heroes) {
    expect(Number.isFinite(h.hp)).toBe(true);
    expect(Number.isFinite(h.x)).toBe(true);
    expect(Number.isFinite(h.floor)).toBe(true);
  }
  for (const f of run.fixtures) {
    expect(Number.isFinite(f.hp)).toBe(true);
    expect(Number.isFinite(f.cool)).toBe(true);
  }
}

describe('dreadkeep @nullbound/core determinism', () => {
  it('replays identical (seed, actionLog) sequences to byte-identical snapshots and valid journal checksums', () => {
    const seed = 20261130;
    const actions: DreadkeepAction[] = [
      { type: 'START_RUN', payload: { stageId: 0, mode: 'daily', seed } },
      { type: 'PLACE', payload: { id: 'scythe', floor: 0, x: 2 } },
      { type: 'PLACE', payload: { id: 'acid', floor: 0, x: 2 } },
      { type: 'PLACE', payload: { id: 'duelist', floor: 0, x: 3 } },
      { type: 'RELEASE', payload: {} },
      ...Array.from({ length: 45 }, (): DreadkeepAction => ({ type: 'TICK', payload: { dt: 0.1 } })),
      { type: 'CAST', payload: { id: 'meteor', floor: 0 } },
      ...Array.from({ length: 25 }, (): DreadkeepAction => ({ type: 'TICK', payload: { dt: 0.1 } })),
    ];

    const hostA = createDreadkeepHost(seed);
    const hostB = createDreadkeepHost(seed);

    for (const action of actions) {
      hostA.dispatch(action);
      hostB.dispatch(action);
    }

    const stateA = hostA.getState();
    const stateB = hostB.getState();

    expect(JSON.stringify(stateA)).toBe(JSON.stringify(stateB));
    expect(computeStateChecksum(stateA)).toBe(computeStateChecksum(stateB));

    const replay = hostA.replay(seed, actions, hostA.getJournal());
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(computeStateChecksum(stateA));

    const tampered = actions.slice();
    tampered[1] = { type: 'PLACE', payload: { id: 'scythe', floor: 0, x: 4 } };
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('persists checkpoints via save()/load() and supports deterministic rewind()', () => {
    const seed = 20261201;
    const host = createDreadkeepHost(seed);
    host.dispatch({ type: 'START_RUN', payload: { stageId: 0, mode: 'campaign', seed } });
    host.dispatch({ type: 'PLACE', payload: { id: 'teeth', floor: 0, x: 1 } });
    host.dispatch({ type: 'PLACE', payload: { id: 'scythe', floor: 0, x: 2 } });
    host.dispatch({ type: 'RELEASE', payload: {} });
    for (let i = 0; i < 15; i++) {
      host.dispatch({ type: 'TICK', payload: { dt: 0.1 } });
    }

    const checkpoint = host.save();
    const restored = createDreadkeepHost(seed);
    const loadedState = restored.load(checkpoint);
    expect(JSON.stringify(loadedState)).toBe(JSON.stringify(host.getState()));

    const nextTick: DreadkeepAction = { type: 'TICK', payload: { dt: 0.1 } };
    const stepA = host.dispatch(nextTick);
    const stepB = restored.dispatch(nextTick);
    expect(JSON.stringify(stepA)).toBe(JSON.stringify(stepB));

    const rewound = host.rewind(1);
    expect(JSON.stringify(rewound)).toBe(JSON.stringify(loadedState));
    const replayedStep = host.dispatch(nextTick);
    expect(JSON.stringify(replayedStep)).toBe(JSON.stringify(stepA));
  });

  it('hydrates legacy saves cleanly without losing career or run state', () => {
    const career = freshCareer();
    career.coins = 120;
    const run = createRun(career, 2, 'campaign', 999);
    const host = createDreadkeepHost();
    host.dispatch({ type: 'HYDRATE_STATE', payload: { career, run } });
    expect(host.getState().entities.career.coins).toBe(120);
    expect(host.getState().entities.run?.stage.id).toBe(2);
    expect(host.getState().topology?.solvable).toBe(true);
  });

  it('validates castle floor/ladder TopologyGraph solvability across all 90 campaign stages and procedural seeds', () => {
    for (const stage of STAGES) {
      const check = verifyCastleTopology(stage);
      expect(check.solvable).toBe(true);
      expect(check.pathResult.reachable).toBe(true);
      expect(check.valid).toBe(true);
      expect(check.violations).toEqual([]);
    }

    for (let i = 0; i < 10; i++) {
      const rogueStage = stageFor(i * 9, 5000 + i, 'rogue');
      const check = verifyCastleTopology(rogueStage);
      expect(check.solvable).toBe(true);
      expect(check.valid).toBe(true);
    }
  });

  it('runs 60+ simulation steps across 10 distinct seeds with zero deadlocks or NaNs', () => {
    const seeds = [
      20261101, 20261105, 20261110, 20261115, 20261120,
      20261125, 20261130, 1337, 424242, 987654,
    ];

    for (let i = 0; i < seeds.length; i++) {
      const seed = seeds[i];
      const mode = i % 3 === 0 ? 'daily' : i % 3 === 1 ? 'rogue' : 'endless';
      const host = createDreadkeepHost(seed);
      host.dispatch({ type: 'START_RUN', payload: { stageId: 0, mode, seed } });
      host.dispatch({ type: 'PLACE', payload: { id: 'scythe', floor: 0, x: 2 } });
      host.dispatch({ type: 'PLACE', payload: { id: 'acid', floor: 0, x: 2 } });
      host.dispatch({ type: 'PLACE', payload: { id: 'duelist', floor: 0, x: 3 } });
      host.dispatch({ type: 'RELEASE', payload: {} });

      for (let stepIdx = 0; stepIdx < 65; stepIdx++) {
        const run = host.getState().entities.run!;
        if (run.phase === 'build') {
          host.dispatch({ type: 'RELEASE', payload: {} });
        } else if (run.phase === 'wave') {
          host.dispatch({ type: 'TICK', payload: { dt: 0.1 } });
        } else if (run.phase === 'won' || run.phase === 'lost') {
          host.dispatch({ type: 'REWARD', payload: {} });
          break;
        }
        assertFiniteRunState(host.getState().entities.run);
      }

      const finalRun = host.getState().entities.run!;
      expect(finalRun.time).toBeGreaterThan(0);
      assertFiniteRunState(finalRun);
    }
  });

  it('uses EngineHost PRNG for nightmare draft options without deadlocks', () => {
    const seed = 777123;
    const host = createDreadkeepHost(seed);
    host.dispatch({ type: 'START_RUN', payload: { stageId: 0, mode: 'rogue', seed } });
    const run = structuredClone(host.getState().entities.run!);
    run.phase = 'won';
    host.dispatch({
      type: 'HYDRATE_STATE',
      payload: { career: host.getState().entities.career, run },
    });
    const expanded = host.dispatch({ type: 'EXPAND', payload: {} });
    expect(expanded.events[0]?.type).toBe('EXPANDED');
    const draftRun = host.getState().entities.run!;
    expect(draftRun.phase).toBe('draft');
    expect(draftRun.draft.length).toBe(3);

    const chosen = host.dispatch({ type: 'CHOOSE_POWER', payload: { id: draftRun.draft[0] } });
    expect(chosen.events[0]?.type).toBe('POWER_CHOSEN');
    expect(host.getState().entities.run?.phase).toBe('build');
    expect(host.getState().topology?.solvable).toBe(true);
  });
});
