import { describe, expect, it } from 'vitest';
import { DeterministicPRNG, computeStateChecksum, findShortestPath } from '@nullbound/core';
import puzzles from '../src/puzzles.json';
import {
  createTintHost, defaultProgress, restoreTintHost, saveTintProgress,
  validProgress, type TintAction,
} from '../src/sim/kernel';
import { boardTopology } from '../src/sim/topology';
import { DIRECTIONS, endlessPolicy, newGame, previewSlide, slide, validState } from '../src/rules';
import { campaignRoutes } from './routes';

const start = (seed: number, mode: 'campaign' | 'daily' | 'endless' = 'endless', id = 0): TintAction =>
  ({ type: 'START', payload: { id, mode, seed } });
const move = (direction: typeof DIRECTIONS[number]): TintAction => ({ type: 'SLIDE', payload: { direction } });
const run = (host: ReturnType<typeof createTintHost>) => host.getState().entities.run!;

function finite(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value);
  if (value instanceof Map) return [...value.values()].every(finite);
  return value && typeof value === 'object' ? Object.values(value).every(finite) : true;
}

describe('Tint Tactics nullbound kernel', () => {
  it('replays a fixed seed/action log into byte-identical snapshots, checkpoints and verified journals', () => {
    const seed = 20261204;
    const actions: TintAction[] = [
      start(seed), move('left'), move('up'), { type: 'UNDO', payload: null }, move('right'),
      { type: 'SET_DIFFICULTY', payload: { difficulty: 2 } },
      start(seed, 'daily'), { type: 'HINT_USED', payload: null }, move('left'),
    ];
    const a = createTintHost(seed), b = createTintHost(seed);
    for (const action of actions) {
      const previous = a.getState(), before = JSON.stringify(previous);
      const input = JSON.stringify(action);
      const first = a.dispatch(action), second = b.dispatch(structuredClone(action));
      expect(JSON.stringify(first)).toBe(JSON.stringify(second));
      expect(a.save()).toBe(b.save()); // Includes the topology Maps and PRNG checkpoint.
      expect(JSON.stringify(previous)).toBe(before);
      expect(JSON.stringify(action)).toBe(input);
    }
    expect(a.replay(seed, actions, a.getJournal())).toEqual({
      valid: true, finalChecksum: computeStateChecksum(a.getState()),
    });
    expect(a.replay(seed, actions.slice(1), a.getJournal()).valid).toBe(false);
    const altered = structuredClone(actions);
    altered[0] = start(seed + 1);
    expect(a.replay(seed, altered, a.getJournal()).valid).toBe(false);
  });

  it('uses the host PRNG for spawns and stores the stream in the legacy seed field', () => {
    const host = createTintHost(44);
    host.dispatch(start(44));
    const expected = structuredClone(run(host));
    expected.mode = 'campaign'; // Observe the board after movement, before an Endless spawn.
    slide(expected, 'left', true, false);
    const empty = expected.board.flatMap((tile, i) => tile === 0 ? [i] : []);
    const prng = new DeterministicPRNG(44);
    expected.board[empty[prng.nextInt(0, empty.length - 1)]] = 1;
    const next = [1, 2, 3, 1, 2][prng.nextInt(0, 4)];
    const saved = host.save();
    for (const d of DIRECTIONS) previewSlide(run(host), d);
    endlessPolicy(run(host), 3);
    expect(host.save()).toBe(saved); // Lookahead must never advance live randomness.
    host.dispatch(move('left'));
    expect(run(host).board).toEqual(expected.board);
    expect(run(host).next).toBe(next);
    expect(run(host).seed).toBe(prng.getState());
    expect(host.getState().flags.randomState).toBe(prng.getState());
  });

  it('round-trips checkpoints and preserves undo/reapply after a reload', () => {
    const host = createTintHost(301);
    host.dispatch(start(301));
    host.dispatch(move('left'));
    const afterMove = structuredClone(run(host));
    const restored = restoreTintHost(JSON.parse(JSON.stringify(saveTintProgress(host))));
    expect(restored.save()).toBe(host.save());
    restored.dispatch({ type: 'UNDO', payload: null });
    expect(run(restored).moves).toBe(0);
    expect(restored.getState().flags.randomState).toBe(301);
    restored.dispatch(move('left'));
    expect(run(restored)).toEqual(afterMove);
    expect(restored.getState().entities.undos).toBe(1);
    for (const d of ['down', 'right', 'up'] as const) {
      restored.dispatch(move(d));
      host.dispatch(move(d));
      expect(run(restored)).toEqual(run(host));
    }
  });

  it('rewinds across the 64-tick checkpoint boundary and reproduces continuation', () => {
    const host = createTintHost(7391);
    host.dispatch(start(7391));
    const snapshots = [host.save()];
    const actions: TintAction[] = [];
    for (let i = 0; i < 80; i++) {
      const action = i % 2 === 0 ? move('left') : { type: 'UNDO', payload: null } as const;
      actions.push(action);
      host.dispatch(action);
      snapshots.push(host.save());
    }
    host.rewind(30);
    expect(host.save()).toBe(snapshots[50]);
    for (let i = 50; i < actions.length; i++) host.dispatch(actions[i]);
    expect(host.save()).toBe(snapshots[80]);
  });

  it('imports legacy runs exactly and rejects damaged or stale optional checkpoints without losing progress', () => {
    const legacy = defaultProgress();
    legacy.run = newGame(puzzles[17], 'daily', 20261203, 1);
    slide(legacy.run, 'left');
    legacy.stars[2] = 3;
    legacy.hints = 2;
    legacy.daily['20261202'] = 3;
    const imported = restoreTintHost(legacy);
    expect(imported.getState().entities).toEqual(legacy);
    expect(run(imported).puzzle.id).toBe(17); // Never regenerate an old daily board.
    const save = saveTintProgress(imported);
    const damaged = JSON.parse(save.kernel as string);
    damaged.checkpoint = damaged.checkpoint.replace('20261203', '20261204');
    expect(() => createTintHost().load(JSON.stringify(damaged))).toThrow();
    for (const kernel of ['{broken', JSON.stringify(damaged), createTintHost().save()]) {
      const restored = restoreTintHost({ ...legacy, kernel });
      expect(restored.getState().entities).toEqual(legacy);
      expect(restored.getState().tick).toBe(1);
    }
    expect(() => imported.dispatch({ type: 'HYDRATE', payload: { ...legacy, run: { ...legacy.run!, board: [NaN] } } })).toThrow();
  });

  it('preserves all 48 exact-par routes, completion stars and terminal transitions through dispatch', () => {
    const host = createTintHost(77);
    const actions: TintAction[] = [];
    for (const { id, solution } of campaignRoutes) {
      const action = start(77, 'campaign', id);
      actions.push(action);
      host.dispatch(action);
      const expected = newGame(puzzles[id], 'campaign', 77);
      for (const direction of solution) {
        slide(expected, direction);
        actions.push(move(direction));
        const events = host.dispatch(move(direction)).events;
        expect(events.some(event => event.type === 'SLID')).toBe(true);
        expect(run(host)).toEqual(expected);
      }
      expect(run(host).status).toBe('won');
      expect(run(host).moves).toBe(puzzles[id].par);
    }
    expect(host.getState().entities.stars).toEqual(Array(48).fill(3));
    expect(host.getState().entities.played).toBe(48);
    expect(host.replay(77, actions, host.getJournal()).valid).toBe(true);
  });

  it('uses grid topology for neighbors without wrapping rows or misrepresenting puzzle solvability', () => {
    for (const { w, h } of puzzles) {
      const graph = boardTopology(w, h);
      expect(graph.nodes.size).toBe(w * h);
      for (const [id, neighbors] of graph.adjacency) {
        for (const neighbor of neighbors) {
          const a = Number(id), b = Number(neighbor);
          expect(Math.abs(a % w - b % w) + Math.abs(Math.floor(a / w) - Math.floor(b / w))).toBe(1);
          expect(graph.adjacency.get(neighbor)).toContain(id);
        }
      }
      const path = findShortestPath(graph, '0', String(w * h - 1));
      expect(path.reachable).toBe(true);
      expect(path.totalCost).toBe(w + h - 2);
    }
  });

  it('preserves difficulty budgets, hint/undo star penalties and one-time completion recording', () => {
    const solution = campaignRoutes[0].solution;
    for (const penalty of ['none', 'hint', 'undo'] as const) {
      const host = createTintHost(42);
      host.dispatch({ type: 'SET_DIFFICULTY', payload: { difficulty: 2 } });
      host.dispatch(start(42, 'campaign'));
      expect(run(host).puzzle.budget).toBe(puzzles[0].par);
      if (penalty === 'hint') host.dispatch({ type: 'HINT_USED', payload: null });
      if (penalty === 'undo') {
        host.dispatch(move(solution[0]));
        host.dispatch({ type: 'UNDO', payload: null });
      }
      for (const direction of solution) host.dispatch(move(direction));
      expect(run(host).status).toBe('won');
      expect(host.getState().entities.stars[0]).toBe(penalty === 'hint' ? 1 : penalty === 'undo' ? 2 : 3);
      expect(host.getState().entities.played).toBe(1);
      expect(host.dispatch(move('left')).events).toEqual([]);
      expect(host.getState().entities.played).toBe(1);
    }
  });

  it('completes 80 progressing turns across each of 10 seeds without unhandled deadlocks or invalid state', () => {
    const results = new Set<string>();
    for (let seed = 0; seed < 10; seed++) {
      const host = createTintHost(seed), mirror = createTintHost(seed);
      const actions: TintAction[] = [
        { type: 'SET_DIFFICULTY', payload: { difficulty: (seed % 3) as 0 | 1 | 2 } }, start(seed),
      ];
      for (const action of actions) { host.dispatch(action); mirror.dispatch(action); }
      for (let step = 0; step < 80; step++) {
        if (run(host).status === 'lost') {
          expect(DIRECTIONS.some(d => previewSlide({ ...run(host), status: 'active' }, d).changed)).toBe(false);
          const restart = start(seed + (step + 1) * 100);
          actions.push(restart);
          host.dispatch(restart);
          mirror.dispatch(restart);
        }
        expect(run(host).status).toBe('active');
        const direction = endlessPolicy(run(host), 2);
        expect(direction, `seed ${seed} step ${step}`).not.toBeNull();
        const action = move(direction!);
        actions.push(action);
        const moves = run(host).moves;
        host.dispatch(action);
        mirror.dispatch(action);
        expect(run(host).moves).toBe(moves + 1);
        expect(validState(run(host))).toBe(true);
        expect(validProgress(host.getState().entities)).toBe(true);
        expect(finite(host.getState())).toBe(true);
        expect(host.save()).toBe(mirror.save());
      }
      expect(host.replay(seed, actions, host.getJournal()).valid).toBe(true);
      results.add(JSON.stringify(run(host).board));
    }
    expect(results.size).toBe(10);
  }, 20000);
});

it('maps each rotated prediction to the exact subsequent committed trace', () => {
  const host=createTintHost(971);
  host.dispatch(start(971,'campaign',47));
  for (const direction of campaignRoutes[47].solution) {
    const saved=host.save();
    const predicted=previewSlide(run(host),direction);
    expect(host.save()).toBe(saved);
    host.dispatch(move(direction));
    expect(run(host).last.map(m=>({...m,merged:!!m.merged}))).toEqual(predicted.moves);
  }
});
