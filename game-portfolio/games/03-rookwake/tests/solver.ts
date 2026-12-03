import { start, move, endTurn, legal, type State, type Pos } from '../src/rules';
export type Action = Pos | 'wait';
export function apply(s: State, a: Action) {
  return a === 'wait' ? endTurn(s) : move(s, a);
}
export function solve(initial: State, accept: (s: State) => boolean = (s) => s.status === 'win') {
  const queue: { s: State; parent: number; action: Action }[] = [
      { s: initial, parent: -1, action: 'wait' },
    ],
    seen = new Map<string, number>();
  const push = (s: State, parent: number, action: Action) => {
    if (s.status === 'loss') return;
    const k = JSON.stringify([
      s.rook,
      s.lanterns,
      s.turn,
      s.health,
      s.chain,
      s.bestChain,
      s.ward,
      s.bonusTurns,
    ]);
    if ((seen.get(k) ?? -1) >= s.score) return;
    seen.set(k, s.score);
    queue.push({ s, parent, action });
  };
  for (let h = 0; h < queue.length && h < 400000; h++) {
    const { s } = queue[h];
    if (accept(s)) {
      const actions: Action[] = [];
      for (let i = h; queue[i].parent >= 0; i = queue[i].parent) actions.unshift(queue[i].action);
      return { state: s, actions, nodes: h };
    }
    if (s.status !== 'play') continue;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      for (let n = 1; n <= 4; n++) {
        const q = { x: s.rook.x + dx * n, y: s.rook.y + dy * n };
        if (legal(s, q)) push(move(s, q), h, q);
      }
    push(endTurn(s), h, 'wait');
  }
  return null;
}
export const campaignSolution = (m: number) => solve(start(m));
