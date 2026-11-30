import { describe, expect, it } from 'vitest';
import {
  STAGES,
  apply,
  freshBoard,
  legalActions,
  solve,
  validBoard,
  type Action,
  type Board,
  type Result,
  type Stage,
} from '../src/rules';

type Step = { board: Board; actions: Action[]; result?: Result };
function search(
  stage: Stage,
  predicate: (result: Result, actions: Action[]) => boolean,
  limit = 22,
): Step | undefined {
  const queue: Step[] = [{ board: freshBoard(stage), actions: [] }];
  const seen = new Set<string>();
  while (queue.length) {
    const current = queue.shift()!;
    if (current.actions.length >= limit || current.board.failure || current.board.won) continue;
    const key = JSON.stringify([
      current.board.node,
      current.board.levers,
      current.board.moves,
      current.board.cargo,
      current.board.bellUntil,
      current.board.arrivals,
      current.board.visits,
    ]);
    if (seen.has(key)) continue;
    seen.add(key);
    for (const action of legalActions(stage, current.board)) {
      const result = apply(stage, current.board, action),
        actions = [...current.actions, action];
      if (predicate(result, actions)) return { board: result.board, actions, result };
      if (!result.loss && !result.win) queue.push({ board: result.board, actions });
    }
  }
}
function loss(message: string) {
  return STAGES.map((s) => ({
    s,
    hit: search(s, (r) => r.loss && r.message.includes(message)),
  })).find((x) => x.hit);
}
function replay(stage: Stage, actions: Action[]) {
  return actions.reduce((b, a) => apply(stage, b, a).board, freshBoard(stage));
}

describe('Junction Bloom mechanical regressions', () => {
  it('finds a real crossing collision and a legal wait-based avoidance route', () => {
    const collision = loss('Freight collision');
    expect(collision?.hit?.result?.loss).toBe(true);
    const route = solve(collision!.s);
    expect(route.some((a) => a.kind === 'wait')).toBe(true);
    const safe = replay(collision!.s, route);
    expect(safe.failure).toBeUndefined();
    expect(safe.won).toBe(true);
  });

  it('loses on cream-before-red and can take the legal ordered route', () => {
    const cream = loss('cream platform needs the red service');
    expect(cream?.s.ordered).toBe(true);
    expect(cream?.hit?.result?.loss).toBe(true);
    const safe = replay(cream!.s, solve(cream!.s));
    expect(safe.arrivals.indexOf('red')).toBeLessThan(safe.arrivals.indexOf('cream'));
    expect(safe.won).toBe(true);
  });

  it('loses when the bridge window expires while bell timing solves it', () => {
    const expired = loss('bridge window closed');
    expect(expired?.s.bridgeRequired).toBe(true);
    expect(expired?.hit?.result?.loss).toBe(true);
    const safe = replay(expired!.s, solve(expired!.s));
    expect(safe.visits).toContain('bell');
    expect(safe.visits).toContain('bridge');
    expect(safe.won).toBe(true);
  });

  it('rejects an empty depot and refuses a terminal missing required cargo or stamp', () => {
    const depot = loss('depot needs a loaded seed train');
    expect(depot?.hit?.result?.loss).toBe(true);
    const terminal = STAGES.filter((s) => s.required.some((x) => x === 'seed' || x === 'stamp'))
      .map((s) => ({
        s,
        hit: search(s, (r) => r.loss && r.message.includes('Terminal refused: missing')),
      }))
      .find((x) => x.hit);
    expect(terminal?.hit?.result?.loss).toBe(true);
    expect(terminal?.s.required.some((x) => x === 'seed' || x === 'stamp')).toBe(true);
  });

  it('exhausts the movement budget through legal waits', () => {
    const stage = STAGES.find((s) => s.limit > 20)!;
    let board = freshBoard(stage),
      result: Result | undefined;
    while (!board.failure) {
      result = apply(stage, board, { kind: 'wait' });
      board = result.board;
    }
    expect(result?.loss).toBe(true);
    expect(result?.message).toContain('Last light');
    expect(board.moves).toBe(stage.limit);
  });

  it('rejects corrupted persisted boards without mutating a valid board', () => {
    const stage = STAGES[0],
      board = freshBoard(stage);
    expect(validBoard(stage, board)).toBe(true);
    expect(validBoard(stage, { ...board, levers: [2, 0, 0, 0] })).toBe(false);
    expect(validBoard(stage, { ...board, node: 'made-up' })).toBe(false);
    expect(validBoard(stage, { ...board, history: Array(stage.limit + 3).fill('wait') })).toBe(
      false,
    );
  });
});
