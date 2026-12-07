import { describe, expect, it } from 'vitest';
import { DeterministicPRNG, EngineHost, computeStateChecksum } from '@nullbound/core';
import {
  STAGES,
  daily,
  findStagePath,
  freshBoard,
  isStageTopologySolvable,
  legalActions,
  solve,
  validateStageTopology,
} from '../src/rules';
import {
  createJunctionHost,
  junctionDefinition,
  type JunctionAction,
} from '../src/sim/kernel';

describe('27-junction-bloom @nullbound/core determinism', () => {
  it('produces byte-identical snapshots and checksums on fixed-seed replay', () => {
    const seed = 20261204;
    const actions: JunctionAction[] = [
      { type: 'START_RUN', payload: { mode: 'career', stage: 0, day: '2026-12-04' } },
      ...solve(STAGES[0]).map(
        (action): JunctionAction => ({ type: 'APPLY_ACTION', payload: { action } }),
      ),
      { type: 'CLAIM_STAGE', payload: {} },
      ...solve(STAGES[1])
        .slice(0, 3)
        .map((action): JunctionAction => ({ type: 'APPLY_ACTION', payload: { action } })),
      { type: 'RETRY_STAGE', payload: {} },
    ];

    const hostA = createJunctionHost(seed);
    const hostB = createJunctionHost(seed);
    for (const action of actions) {
      hostA.dispatch(action);
      hostB.dispatch(action);
    }

    const snapA = hostA.getState();
    const snapB = hostB.getState();
    expect(JSON.stringify(snapA)).toBe(JSON.stringify(snapB));
    expect(computeStateChecksum(snapA)).toBe(computeStateChecksum(snapB));

    const replay = hostA.replay(seed, actions, hostA.getJournal());
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(computeStateChecksum(snapA));

    const tampered: JunctionAction[] = [
      actions[0],
      { type: 'APPLY_ACTION', payload: { action: { kind: 'wait' } } },
      ...actions.slice(2),
    ];
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('supports save/load, rewind, and legacy HYDRATE_RUN checkpoints', () => {
    const host = createJunctionHost(99);
    host.dispatch({ type: 'START_RUN', payload: { mode: 'endless', day: '2026-12-04' } });
    const stageId = host.getState().entities.active!.stage;
    const solution = solve(STAGES[stageId]);
    expect(solution.length).toBeGreaterThan(2);

    host.dispatch({ type: 'APPLY_ACTION', payload: { action: solution[0] } });
    const saved = host.save();
    const beforeSecond = host.getState();

    const restored = new EngineHost(junctionDefinition);
    expect(restored.load(saved)).toEqual(beforeSecond);

    const nextAction: JunctionAction = {
      type: 'APPLY_ACTION',
      payload: { action: solution[1] },
    };
    expect(restored.dispatch(nextAction)).toEqual(host.dispatch(nextAction));

    expect(host.rewind(1)).toEqual(beforeSecond);
    expect(host.dispatch(nextAction).snapshot).toEqual(restored.getState());

    const legacyHost = createJunctionHost(123);
    const legacyBoard = freshBoard(STAGES[5]);
    legacyHost.dispatch({
      type: 'HYDRATE_RUN',
      payload: {
        active: {
          stage: 5,
          mode: 'career',
          board: legacyBoard,
          day: '2026-12-04',
          index: 0,
          streak: 0,
          total: 0,
        },
      },
    });
    expect(legacyHost.getState().entities.active?.stage).toBe(5);
  });

  it('validates all 48 stage rail graphs with TopologyGraph tools', () => {
    for (const s of STAGES) {
      expect(isStageTopologySolvable(s), `Stage ${s.id} topology solvable`).toBe(true);
      const path = findStagePath(s, 'start', 'goal');
      expect(path.reachable, `Stage ${s.id} shortest path`).toBe(true);
      expect(path.path[0]).toBe('start');
      expect(path.path[path.path.length - 1]).toBe('goal');
      const report = validateStageTopology(s);
      expect(report.valid, `Stage ${s.id} invariants: ${report.violations.join(', ')}`).toBe(
        true,
      );
    }
  });

  it('generates deterministic distinct daily schedules via DeterministicPRNG', () => {
    const a = daily('2026-12-04');
    const b = daily('2026-12-04');
    const c = daily('2026-12-05');
    expect(a).toEqual(b);
    expect(a).toHaveLength(4);
    expect(new Set(a).size).toBe(4);
    expect(a.every((id) => id >= 0 && id < 48)).toBe(true);
    expect(c).not.toEqual(a);
  });

  it('runs 10 seeds x 60+ steps without deadlocks, NaNs, or uncaught exceptions', () => {
    const seeds = [1, 7, 42, 108, 256, 512, 1024, 4096, 9999, 77777];
    for (const seed of seeds) {
      const host = createJunctionHost(seed);
      const prng = new DeterministicPRNG(seed);
      host.dispatch({ type: 'START_RUN', payload: { mode: 'endless', day: '2026-12-04' } });

      let steps = 0;
      let planned: ReturnType<typeof solve> = [];

      while (steps < 65) {
        const active = host.getState().entities.active!;
        if (active.board.won) {
          host.dispatch({ type: 'CLAIM_STAGE', payload: {} });
          planned = [];
          steps++;
          continue;
        }
        if (active.board.failure) {
          host.dispatch({ type: 'RETRY_STAGE', payload: {} });
          planned = [];
          steps++;
          continue;
        }
        if (planned.length === 0) {
          planned = solve(STAGES[active.stage], active.board);
          if (planned.length === 0) {
            const legal = legalActions(STAGES[active.stage], active.board);
            expect(legal.length).toBeGreaterThan(0);
            planned = [legal[prng.nextInt(0, legal.length - 1)]];
          }
        }
        const next = planned.shift()!;
        const res = host.dispatch({ type: 'APPLY_ACTION', payload: { action: next } });
        const b = res.snapshot.entities.active!.board;
        expect(Number.isNaN(b.moves)).toBe(false);
        expect(Number.isNaN(b.score)).toBe(false);
        expect(Number.isNaN(b.combo)).toBe(false);
        steps++;
      }
      expect(steps).toBeGreaterThanOrEqual(65);
    }
  });
});
