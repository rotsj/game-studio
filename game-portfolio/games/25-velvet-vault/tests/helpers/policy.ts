import {
  attempt,
  assess,
  available,
  buy,
  contracts,
  initial,
  reroll,
  toggle,
  type Game,
  type Mode,
  type Tool,
} from '../../src/rules';
export type Action =
  | { type: 'toggle'; index: number }
  | { type: 'reroll' }
  | { type: 'attempt'; index: number }
  | { type: 'buy'; tool: Tool };
export const chooseAction = (g: Game): Action => {
  const c = available(g),
    good = c.find((x) => assess(g, contracts.indexOf(x)).valid);
  if (g.rerolls && !good) {
    const i = g.dice.findIndex((v, i) => v >= 5 && !g.locked[i]);
    if (i >= 0) return { type: 'toggle', index: i };
    return { type: 'reroll' };
  }
  return {
    type: 'attempt',
    index: contracts.indexOf(good ?? c.slice().sort((a, b) => a.heat - b.heat)[0]),
  };
};
export const run = (seed: number, tactical = true, mode: Mode = 'run') => {
  let g = initial(seed, mode),
    seen = new Set<number>();
  let turns = 0;
  while (g.status === 'playing' && g.stage < 96 && turns++ < 480) {
    g.hand.forEach((x) => seen.add(x));
    const a = tactical ? chooseAction(g) : { type: 'attempt' as const, index: g.hand[0] };
    g =
      a.type === 'toggle'
        ? toggle(g, a.index)
        : a.type === 'reroll'
          ? reroll(g)
          : a.type === 'buy'
            ? buy(g, a.tool)
            : attempt(g, a.index);
  }
  return { g, seen };
};
