import { type Chart, neighbor, rotate, trace } from '../src/game';
// A player-information solver: it reads visible ports, arrows and link labels.
// It never consults the generator's solution or original rotation fields.
export function solveVisible(chart: Chart, limit = 300000) {
  const c = { ...chart, tiles: [...chart.tiles], valves: [...chart.valves] };
  const groups: number[][] = [];
  const seen = new Set<number>();
  for (let i = 0; i < c.tiles.length; i++) {
    if (seen.has(i)) continue;
    const group = c.pairs.find((p) => p.includes(i)) ?? [i];
    groups.push(group);
    group.forEach((j) => seen.add(j));
  }
  const groupOf = c.tiles.map((_, i) => groups.findIndex((g) => g.includes(i)));
  const assigned: (number | null)[] = groups.map((g) => (g.some((i) => c.locked[i]) ? 0 : null));
  let nodes = 0;
  const mask = (i: number) => rotate(c.tiles[i], assigned[groupOf[i]] ?? 0);
  function search(cost: number): number[] | null {
    if (++nodes > limit || cost > c.budget - c.used) return null;
    const wet = new Set([c.source]),
      queue = [c.source],
      needs = new Map<number, Map<number, number>>();
    while (queue.length) {
      const i = queue.pop()!;
      for (let d = 0; d < 4; d++) {
        if (!(mask(i) & (1 << d))) continue;
        const j = neighbor(i, d, c.size),
          opposite = 1 << ((d + 2) % 4);
        if (j < 0) return null;
        const group = groupOf[j];
        if (assigned[group] === null) {
          if (!needs.has(group)) needs.set(group, new Map());
          const map = needs.get(group)!;
          map.set(j, (map.get(j) ?? 0) | opposite);
        } else {
          if (!(mask(j) & opposite)) return null;
          if (!wet.has(j)) {
            wet.add(j);
            queue.push(j);
          }
        }
      }
    }
    if (!needs.size) {
      const candidate = {
        ...c,
        tiles: c.tiles.map((v, i) => rotate(v, assigned[groupOf[i]] ?? 0)),
        valves: c.valves.map((v, i) => rotate(v, assigned[groupOf[i]] ?? 0)),
      };
      return trace(candidate).connected ? assigned.map((n) => n ?? 0) : null;
    }
    let chosen = -1,
      options: number[] = [];
    for (const [group, ports] of needs) {
      const allowed = [0, 1, 2, 3].filter(
        (n) =>
          cost + n <= c.budget - c.used &&
          [...ports].every(([i, bits]) => (rotate(c.tiles[i], n) & bits) === bits),
      );
      if (!allowed.length) return null;
      if (chosen < 0 || allowed.length < options.length) {
        chosen = group;
        options = allowed;
      }
    }
    for (const n of options) {
      assigned[chosen] = n;
      const result = search(cost + n);
      if (result) return result;
    }
    assigned[chosen] = null;
    return null;
  }
  const result = search(0);
  return {
    moves: result ? result.flatMap((n, g) => Array(n).fill(groups[g][0]) as number[]) : null,
    nodes,
  };
}
