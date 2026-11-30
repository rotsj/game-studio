import { start, move, endTurn, flare, legal, reach, type State, type Pos } from '../src/rules';
export type Action = Pos | 'wait' | 'flare';
export function solve(initial: State) {
  const queue: { s: State; parent: number; action: Action }[] = [
      { s: initial, parent: -1, action: 'wait' },
    ],
    seen = new Map<string, number>();
  const push = (s: State, parent: number, action: Action) => {
    if (s.status === 'loss') return;
    const key = JSON.stringify([
      s.rook,
      s.lanterns,
      s.carrying,
      s.turn,
      s.flares,
      s.doorOpen,
      s.relayIndex,
    ]);
    if ((seen.get(key) ?? -1) >= s.health) return;
    seen.set(key, s.health);
    queue.push({ s, parent, action });
  };
  for (let h = 0; h < queue.length && h < 300000; h++) {
    const { s } = queue[h];
    if (s.status === 'win') {
      const actions: Action[] = [];
      for (let i = h; queue[i].parent >= 0; i = queue[i].parent) actions.unshift(queue[i].action);
      return { state: s, actions, nodes: h };
    }
    if (s.status !== 'play') continue;
    for (const [dx, dy] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ])
      for (let n = 1; n <= reach(s); n++) {
        const p = { x: s.rook.x + dx * n, y: s.rook.y + dy * n };
        if (legal(s, p)) push(move(s, p), h, p);
      }
    push(endTurn(s), h, 'wait');
    if (s.flares) push(flare(s), h, 'flare');
  }
  return null;
}
export const apply = (s: State, a: Action) =>
  a === 'wait' ? endTurn(s) : a === 'flare' ? flare(s) : move(s, a);
export const campaignSolution = (m: number) => solve(start(m));
