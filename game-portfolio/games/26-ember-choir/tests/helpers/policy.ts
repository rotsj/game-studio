import {
  STAGES,
  neighbors,
  resolve,
  validChain,
  won,
  emptyObjectives,
  objectiveKey,
  type Cell,
  type Objectives,
  type Stage,
} from '../../src/rules';
export function chains(c: (Cell | null)[]) {
  const out: number[][] = [],
    seen = new Set<string>();
  function walk(p: number[]) {
    if (p.length >= 2) {
      const key = p
        .slice()
        .sort((a, b) => a - b)
        .join(',');
      if (!seen.has(key)) {
        seen.add(key);
        out.push(p);
      }
    }
    if (p.length >= 7) return;
    for (const n of neighbors(p.at(-1)!))
      if (!p.includes(n) && validChain(c, [...p, n])) walk([...p, n]);
  }
  for (let i = 0; i < 42; i++) if (c[i]) walk([i]);
  return out;
}
function hp(s: Stage, c: (Cell | null)[]) {
  return c.reduce((n, q) => n + (q?.kind === s.family ? (q.hp ?? 1) : 0), 0);
}
function weight(s: Stage, c: (Cell | null)[], p: number[], loadout: string[], o: Objectives) {
  const r = resolve(s, c, p, loadout),
    removed = r.gain[objectiveKey(s)],
    damage = hp(s, c) - hp(s, r.cells);
  return (
    removed * 1000 +
    damage * 100 +
    r.gain.score * 0.7 +
    p.length * 0.2 -
    (o.pressure + r.gain.pressure >= 12 ? 5000 : Math.max(0, r.gain.pressure) * 8)
  );
}
const add = (a: Objectives, b: Objectives): Objectives => ({
  score: a.score + b.score,
  rescued: a.rescued + b.rescued,
  seals: a.seals + b.seals,
  armor: a.armor + b.armor,
  embers: a.embers + b.embers,
  boss: a.boss + b.boss,
  switches: a.switches + b.switches,
  pressure: Math.max(0, a.pressure + b.pressure),
});
const value = (s: Stage, o: Objectives, c: (Cell | null)[]) =>
  o[objectiveKey(s)] * 10000 - hp(s, c) * 100 + o.score * 3 - o.pressure * 80;
export function choose(
  s: Stage,
  c: (Cell | null)[],
  o: Objectives,
  _turns: number,
  loadout: string[],
) {
  type Node = { cells: (Cell | null)[]; o: Objectives; first: number[] };
  let beam: Node[] = [{ cells: c, o, first: [] }];
  for (let depth = 0; depth < 2; depth++) {
    const next: Node[] = [];
    for (const node of beam) {
      const moves = chains(node.cells)
        .map((p) => ({ p, w: weight(s, node.cells, p, loadout, node.o) }))
        .sort((a, b) => b.w - a.w)
        .slice(0, 12)
        .map((x) => x.p);
      for (const p of moves) {
        const r = resolve(s, node.cells, p, loadout);
        next.push({
          cells: r.cells,
          o: add(node.o, r.gain),
          first: node.first.length ? node.first : p,
        });
      }
    }
    if (!next.length) break;
    next.sort((a, b) => value(s, b.o, b.cells) - value(s, a.o, a.cells));
    beam = next.slice(0, 12);
    if (beam.some((n) => won(s, n.o))) break;
  }
  return beam.sort((a, b) => value(s, b.o, b.cells) - value(s, a.o, a.cells))[0]?.first ?? [];
}
export type PolicyRun = {
  won: boolean;
  turns: number;
  pressure: number;
  trace: number[][];
  objectives: Objectives;
};
export function play(stageId: number, loadout: string[] = ['chorister'], naive = false): PolicyRun {
  const s = STAGES[stageId];
  let cells = s.cells.map((c) => (c ? { ...c } : null));
  if (loadout.includes('ward'))
    for (const c of cells) if (c?.kind === 'seal' && c.hp) c.hp = Math.max(1, c.hp - 1);
  const objectives = emptyObjectives(),
    trace: number[][] = [];
  while (
    trace.length < s.limit + (loadout.includes('candle') ? 2 : 0) &&
    objectives.pressure < 12 &&
    !won(s, objectives)
  ) {
    const p = naive
      ? (chains(cells)[0] ?? [])
      : choose(s, cells, objectives, trace.length, loadout);
    if (!p.length) break;
    const r = resolve(s, cells, p, loadout);
    cells = r.cells;
    for (const k of Object.keys(objectives) as (keyof Objectives)[])
      objectives[k] = Math.max(0, objectives[k] + r.gain[k]);
    trace.push(p);
  }
  return {
    won: won(s, objectives),
    turns: trace.length,
    pressure: objectives.pressure,
    trace,
    objectives,
  };
}
