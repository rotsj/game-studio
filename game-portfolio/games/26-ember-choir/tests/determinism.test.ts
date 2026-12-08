import { describe, expect, it } from 'vitest';
import { computeStateChecksum } from '@nullbound/core';
import {
  STAGES,
  buildBoardTopology,
  daily,
  findBoardPath,
  isBoardTopologySolvable,
} from '../src/rules';
import { fresh, valid } from '../src/session';
import {
  createEmberChoirHost,
  verseStatus,
  type EmberChoirAction,
} from '../src/sim/kernel';
import { chains, choose } from './helpers/policy';

function buildPlayActions(
  seed: number,
  mode: 'career' | 'daily' | 'endless',
  stageId: number,
  targetCommits: number,
): EmberChoirAction[] {
  const probe = createEmberChoirHost(seed);
  const actions: EmberChoirAction[] = [];

  const start: EmberChoirAction = {
    type: 'START_RUN',
    payload: { mode, stageId, day: '2026-12-04' },
  };
  actions.push(start);
  probe.dispatch(start);

  let commits = 0;
  while (commits < targetCommits) {
    const save = probe.getState().entities.save;
    const active = save.active;
    if (!active) break;

    const st = verseStatus(active);
    if (st === 'won') {
      const claim: EmberChoirAction = { type: 'CLAIM_VERSE', payload: {} };
      actions.push(claim);
      probe.dispatch(claim);
      continue;
    }
    if (st === 'lost') {
      const retry: EmberChoirAction = {
        type: 'RETRY_VERSE',
        payload: { day: '2026-12-04' },
      };
      actions.push(retry);
      probe.dispatch(retry);
      continue;
    }

    const s = STAGES[active.stage];
    let path = choose(s, active.cells, active.objectives, active.turns, active.loadout);
    if (!path.length) path = chains(active.cells)[0] ?? [];
    if (!path.length) break;

    for (const idx of path) {
      const pick: EmberChoirAction = { type: 'CHOOSE_CELL', payload: { index: idx } };
      actions.push(pick);
      probe.dispatch(pick);
    }

    const commit: EmberChoirAction = { type: 'COMMIT_CHAIN', payload: {} };
    actions.push(commit);
    probe.dispatch(commit);
    commits++;
  }

  return actions;
}

describe('ember-choir @nullbound/core determinism', () => {
  it('replays identical (seed, actionLog) sequences to byte-identical state snapshots', () => {
    const seed = 2601;
    const actions = buildPlayActions(seed, 'career', 0, 12);

    const hostA = createEmberChoirHost(seed);
    const hostB = createEmberChoirHost(seed);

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

    // Tampered action log fails verification
    const tampered = actions.slice();
    tampered[0] = { type: 'START_RUN', payload: { mode: 'career', stageId: 1, day: '2026-12-04' } };
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('persists and restores random stream across save() / load() and legacy hydration', () => {
    const host = createEmberChoirHost(9001);
    const actions = buildPlayActions(9001, 'daily', 0, 6);
    const split = Math.floor(actions.length / 2);

    for (const action of actions.slice(0, split)) host.dispatch(action);
    const serialized = host.save();

    const restored = createEmberChoirHost(1);
    restored.load(serialized);

    for (const action of actions.slice(split)) {
      host.dispatch(action);
      restored.dispatch(action);
    }

    expect(computeStateChecksum(host.getState())).toBe(computeStateChecksum(restored.getState()));
    expect(valid(restored.getState().entities.save)).toBe(true);

    // Legacy save hydration
    const legacy = fresh();
    legacy.unlocked = 5;
    legacy.wins = 5;
    const hydrated = createEmberChoirHost(42);
    hydrated.dispatch({ type: 'HYDRATE_SAVE', payload: { save: legacy, view: 'home', paused: false } });
    expect(hydrated.getState().entities.save.unlocked).toBe(5);
    expect(valid(hydrated.getState().entities.save)).toBe(true);
  });

  it('supports rewind across the 64-tick checkpoint boundary with deterministic continuation', () => {
    const seed = 777;
    const actions = buildPlayActions(seed, 'career', 0, 20);
    expect(actions.length).toBeGreaterThan(68);

    const host = createEmberChoirHost(seed);
    for (const action of actions) host.dispatch(action);

    const endSnap = host.getState();
    const stepsBack = 5;
    const targetIdx = actions.length - stepsBack;
    const rewound = host.rewind(stepsBack);
    expect(rewound.tick).toBe(targetIdx);

    for (const action of actions.slice(targetIdx)) host.dispatch(action);
    expect(computeStateChecksum(host.getState())).toBe(computeStateChecksum(endSnap));
  });

  it('validates 6x7 board TopologyGraph solvability and pathfinding across all 72 stock verses', () => {
    for (const s of STAGES) {
      const graph = buildBoardTopology(s.cells);
      expect(graph.nodes.size).toBeGreaterThan(0);
      expect(isBoardTopologySolvable(s.cells)).toBe(true);
      const pathRes = findBoardPath(
        s.cells,
        Number(graph.entryNodeId),
        Number(graph.terminalNodeId),
      );
      expect(pathRes.reachable).toBe(true);
      expect(pathRes.path.length).toBeGreaterThan(1);
    }
  });

  it('produces deterministic daily refrains via DeterministicPRNG', () => {
    const a = daily('2026-12-04');
    const b = daily('2026-12-04');
    const c = daily('2026-12-05');
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(4);
    expect(a).not.toEqual(c);
  });

  it('stress-tests 10 seeds x 60+ turns with zero deadlocks or invalid state', () => {
    const seeds = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010];
    for (const [idx, seed] of seeds.entries()) {
      const mode = idx % 3 === 0 ? 'career' : idx % 3 === 1 ? 'daily' : 'endless';
      const stageId = mode === 'career' ? (idx * 7) % 72 : 0;
      const actions = buildPlayActions(seed, mode, stageId, 60);
      expect(actions.length).toBeGreaterThanOrEqual(60);

      const host = createEmberChoirHost(seed);
      for (const action of actions) host.dispatch(action);

      const snap = host.getState();
      expect(valid(snap.entities.save)).toBe(true);
      expect(Number.isNaN(snap.tick)).toBe(false);
      expect(snap.tick).toBe(actions.length);
    }
  }, 90000);
});
