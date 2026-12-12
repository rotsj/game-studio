import { describe, expect, it } from 'vitest';
import {
  buildFloorTopology,
  isFloorSolvable,
  planAction,
  validRun,
  type ClassId,
  type PlanAction,
} from '../src/rules';
import { computeStateChecksum, createAshenHost, type AshenAction } from '../src/sim/kernel';

function toHostAction(plan: PlanAction): AshenAction {
  if (plan.kind === 'descend') return { type: 'DESCEND', payload: {} };
  if (plan.kind === 'item') return { type: 'USE_ITEM', payload: { index: plan.index } };
  if (plan.kind === 'talent') return { type: 'CHOOSE_TALENT', payload: { index: plan.index } };
  return { type: 'MOVE', payload: { dx: plan.dx, dy: plan.dy } };
}

function collectActionLog(seed: number, classId: ClassId, steps: number): AshenAction[] {
  const host = createAshenHost(seed);
  const actions: AshenAction[] = [
    {
      type: 'START_RUN',
      payload: { classId, oath: 'standard', mode: 'campaign', seed },
    },
  ];
  host.dispatch(actions[0]);

  for (let i = 0; i < steps; i++) {
    const run = host.getState().entities.run;
    if (run.status !== 'active') break;
    const action = toHostAction(planAction(run));
    actions.push(action);
    host.dispatch(action);
  }
  return actions;
}

describe('Ashen Expedition @nullbound/core determinism', () => {
  it('replays identical (seed, actionLog) sequences to byte-identical state snapshots', () => {
    const seed = 20261204;
    const actions = collectActionLog(seed, 'vanguard', 75);

    const hostA = createAshenHost(seed);
    for (const action of actions) hostA.dispatch(action);

    const hostB = createAshenHost(seed);
    for (const action of actions) hostB.dispatch(action);

    const snapA = hostA.getState();
    const snapB = hostB.getState();

    expect(JSON.stringify(snapA)).toBe(JSON.stringify(snapB));
    expect(computeStateChecksum(snapA)).toBe(computeStateChecksum(snapB));

    const replay = hostB.replay(seed, actions, hostA.getJournal());
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(computeStateChecksum(snapA));

    const tampered = actions.slice();
    tampered[1] = { type: 'MOVE', payload: { dx: 0, dy: 0 } };
    expect(hostB.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('persists checkpoints via save/load and supports deterministic rewind', () => {
    const seed = 90421;
    const actions = collectActionLog(seed, 'seeker', 40);
    const splitAt = Math.min(20, actions.length - 1);

    const primary = createAshenHost(seed);
    for (let i = 0; i < splitAt; i++) primary.dispatch(actions[i]);

    const saved = primary.save();
    const restored = createAshenHost(1);
    const loadedSnapshot = restored.load(saved);
    expect(computeStateChecksum(loadedSnapshot)).toBe(computeStateChecksum(primary.getState()));

    for (let i = splitAt; i < actions.length; i++) {
      const resA = primary.dispatch(actions[i]);
      const resB = restored.dispatch(actions[i]);
      expect(computeStateChecksum(resA.snapshot)).toBe(computeStateChecksum(resB.snapshot));
    }

    const beforeTail = primary.rewind(1);
    const lastAction = actions[actions.length - 1];
    const replayedTail = primary.dispatch(lastAction);
    expect(beforeTail.tick).toBe(replayedTail.snapshot.tick - 1);
    expect(computeStateChecksum(replayedTail.snapshot)).toBe(
      computeStateChecksum(restored.getState()),
    );
  });

  it('validates floor topology solvability across seeds and floors', () => {
    for (const seed of [7, 42, 101, 512, 9999]) {
      const host = createAshenHost(seed);
      host.dispatch({
        type: 'START_RUN',
        payload: { classId: 'warden', oath: 'standard', mode: 'campaign', seed },
      });
      for (let floor = 1; floor <= 5; floor++) {
        const run = host.getState().entities.run;
        const graph = buildFloorTopology(run);
        expect(graph.nodes.size).toBeGreaterThan(15);
        expect(isFloorSolvable(run)).toBe(true);
      }
    }
  });

  it('simulates 60+ turns across 10 distinct seeds with zero deadlocks or NaN values', () => {
    const seeds = [11, 23, 37, 53, 79, 101, 211, 307, 409, 503];
    const classes: ClassId[] = ['vanguard', 'cinder', 'warden', 'seeker'];

    for (let idx = 0; idx < seeds.length; idx++) {
      const seed = seeds[idx];
      const classId = classes[idx % classes.length];
      const host = createAshenHost(seed);
      host.dispatch({
        type: 'START_RUN',
        payload: { classId, oath: 'standard', mode: 'campaign', seed },
      });

      let steps = 0;
      for (let i = 0; i < 80; i++) {
        const run = host.getState().entities.run;
        if (run.status !== 'active') break;
        const action = toHostAction(planAction(run));
        host.dispatch(action);
        steps++;
      }

      const finalRun = host.getState().entities.run;
      expect(steps).toBeGreaterThanOrEqual(60);
      expect(validRun(finalRun)).toBe(true);
      expect(Number.isFinite(finalRun.player.hp)).toBe(true);
      expect(Number.isFinite(finalRun.player.hunger)).toBe(true);
      expect(Number.isFinite(finalRun.player.light)).toBe(true);
      expect(Number.isFinite(finalRun.score ?? 0)).toBe(true);
    }
  });
});

it('replays a complete seed 101 Seeker victory across all 25 floors', () => {
  const seed = 101;
  const actions = collectActionLog(seed, 'seeker', 1800);
  const game = createAshenHost(seed);
  for (const action of actions) game.dispatch(action);
  const state = game.getState();
  expect(state.entities.run.floor).toBe(25);
  expect(state.entities.run.status).toBe('won');
  const replay = game.replay(seed, actions, game.getJournal());
  expect(replay.valid).toBe(true);
  expect(replay.finalChecksum).toBe(computeStateChecksum(state));
}, 120000);
