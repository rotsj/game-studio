import { expect, it } from 'vitest';
import { act, fresh, select, stages, marksFor, valid, type Action, type State } from '../src/sim/rules';
const batches = (ids: readonly number[]) =>
  ids.flatMap((id, i) => [
    [id],
    ...ids.slice(i + 1).map((x) => [id, x]),
    ...ids.slice(i + 1).flatMap((x, n) => ids.slice(i + n + 2).map((y) => [id, x, y])),
  ]);
const key = (s: State) => `${s.heat}/${s.moves}/${s.chain}/${s.remaining.join(',')}`;
type Step = { action: Action; ids?: number[] };
type Route = { state: State; steps: Step[] };
export function solve(start: State): Route | undefined {
  const queue: Route[] = [{ state: start, steps: [] }],
    best = new Map<string, number>();
  while (queue.length) {
    const route = queue.shift()!,
      s = route.state;
    if (s.status === 'won') return route;
    if (s.status !== 'playing' || (best.get(key(s)) ?? -1) >= s.score) continue;
    best.set(key(s), s.score);
    for (const a of ['stoke', 'vent'] as const)
      queue.push({ state: act(s, a), steps: [...route.steps, { action: a }] });
    for (const batch of batches(s.remaining)) {
      let n = s;
      for (const id of batch) n = select(n, id);
      queue.push({
        state: act(n, 'fire'),
        steps: [...route.steps, { action: 'fire', ids: batch }],
      });
    }
  }
}
it('has a legal deterministic winning line for every authored stage', () => {
  for (let stage = 0; stage < stages.length; stage++) {
    const result = solve(fresh(stage));
    expect(result, stages[stage].name).toBeDefined();
    expect(result!.state.score).toBeGreaterThanOrEqual(stages[stage].goal);
    expect(valid(result!.state)).toBe(true);
    expect(marksFor(result!.state)).toBe(3);
  }
}, 30_000);
it('rewards informed batching materially more than one-pot firing', () => {
  for (let stage = 0; stage < stages.length; stage++) {
    const solved = solve(fresh(stage))!.state;
    let naive = fresh(stage);
    while (naive.status === 'playing') {
      naive = act(select(naive, naive.remaining[0]), 'fire');
    }
    expect(solved.score, stages[stage].name).toBeGreaterThan(naive.score + 4);
  }
}, 30_000);
