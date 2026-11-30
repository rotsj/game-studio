import { type Garden, neighbor } from '../src/game';
export type Move = { tile: number; kind: 'turn' | 'lift' };
// Searches only the visible board. Generator answers are deliberately unused.
export function solveVisible(g: Garden, limit = 1500000) {
  const groups: number[][] = [],
    seen = new Set<number>();
  for (let i = 0; i < g.directions.length; i++) {
    if (seen.has(i)) continue;
    const group = g.links.find((p) => p.includes(i)) ?? [i];
    group.forEach((j) => seen.add(j));
    groups.push(group);
  }
  const groupOf = g.directions.map((_, i) => groups.findIndex((a) => a.includes(i))),
    turns: (number | null)[] = groups.map((a) => (a.some((i) => g.locked[i]) ? 0 : null)),
    heights: (number | null)[] = g.heights.map((h, i) => (g.lifts.includes(i) ? null : h));
  let nodes = 0;
  const path: number[] = [];
  function visit(at: number, cost: number, keys: number): Move[] | null {
    if (++nodes > limit || cost > g.budget - g.moves) return null;
    const key = g.keys.find(([i]) => i === at);
    if (key) keys |= 1 << key[1];
    path.push(at);
    if (at === g.end) {
      if (g.trees.every((i) => path.includes(i))) {
        const result = turns.flatMap((n, k) =>
          Array.from({ length: n ?? 0 }, () => ({ tile: groups[k][0], kind: 'turn' as const })),
        );
        for (const i of g.lifts) {
          const count = heights[i] === null ? 0 : (heights[i]! - g.heights[i] + 4) % 4;
          for (let n = 0; n < count; n++) result.push({ tile: i, kind: 'lift' });
        }
        path.pop();
        return result;
      }
      path.pop();
      return null;
    }
    const portal = g.portals.find(([i]) => i === at),
      group = groupOf[at],
      old = turns[group];
    const choices = portal ? [0] : old === null ? [0, 1, 2, 3] : [old];
    // Prefer nearby objectives; ties keep the cheap clockwise choice first.
    choices.sort((a, b) => {
      const score = (n: number) => {
        const i = neighbor(at, (g.directions[at] + n) % 4, g.size);
        return g.trees.includes(i) && !path.includes(i)
          ? -4
          : g.keys.some(([j, k]) => j === i && !(keys & (1 << k)))
            ? -3
            : n * 0.05;
      };
      return score(a) - score(b);
    });
    for (const n of choices) {
      const next = portal ? portal[1] : neighbor(at, (g.directions[at] + n) % 4, g.size);
      if (next < 0 || path.includes(next)) continue;
      const gate = g.gates.find(([i]) => i === next);
      if (gate && !(keys & (1 << gate[1]))) continue;
      if (!portal) turns[group] = n;
      const extra = !portal && old === null ? n : 0,
        oldHeight = heights[next],
        options = oldHeight === null ? [0, 1, 2, 3] : [oldHeight];
      for (const h of options) {
        if (!portal && Math.abs(heights[at]! - h) > 1) continue;
        heights[next] = h;
        const lifted = oldHeight === null ? (h - g.heights[next] + 4) % 4 : 0;
        const result = visit(next, cost + extra + lifted, keys);
        if (result) return result;
      }
      heights[next] = oldHeight;
      turns[group] = old;
    }
    path.pop();
    return null;
  }
  return { moves: visit(g.start, 0, 0), nodes };
}
