import {
  copy,
  intent,
  playCard,
  sealCard,
  breakLaw,
  endBeat,
  revise,
  continueChapter,
  collect,
  finish,
  freshCareer,
  makeRun,
  type Run,
  type Career,
} from '../src/rules';
import { CARD, type School } from '../src/content';
export type Move = { kind: 'play' | 'seal' | 'break' | 'end'; index: number };
export function apply(r: Run, m: Move) {
  return m.kind === 'play'
    ? playCard(r, m.index)
    : m.kind === 'seal'
      ? sealCard(r, m.index)
      : m.kind === 'break'
        ? breakLaw(r, m.index)
        : endBeat(r);
}
function value(r: Run) {
  if (r.status === 'lost') return -10000;
  if (r.status === 'reward') return 10000 + r.hp * 3;
  const attack = intent(r).damage + r.debt;
  return (
    r.hp * 3 -
    r.enemy.hp * 2 +
    Math.min(r.guard, attack) * 2.8 +
    r.enemy.poison * 4 +
    r.enemy.burn * 3 +
    r.enemy.weak * 2 +
    r.enemy.expose * 2 -
    r.poison * 4 +
    r.hand.length * 0.5 +
    r.energy * 0.5 +
    r.thorns * 1.6 +
    r.laws.reduce(
      (n, l) => n + l.charges * { ember: 3, jade: 3.5, iron: 2.5, echo: 1.5 }[CARD[l.id].school],
      0,
    )
  );
}
export function choose(r: Run): Move {
  const choices: Move[] = [
    { kind: 'end', index: 0 },
    ...r.hand.map((_, index) => ({ kind: 'play' as const, index })),
    ...r.hand.map((_, index) => ({ kind: 'seal' as const, index })),
    ...r.laws.map((_, index) => ({ kind: 'break' as const, index })),
  ];
  let best = choices[0],
    score = -Infinity;
  for (const m of choices) {
    const x = copy(r);
    if (!apply(x, m)) continue;
    const s = value(x) + (m.kind === 'end' ? -4 : 0);
    if (s > score) {
      score = s;
      best = m;
    }
  }
  return best;
}
export function revision(r: Run) {
  if (r.hp < r.maxHp * 0.7) return 'rest';
  const desired = r.offers.find((id) => {
    const e = CARD[id].effect;
    return (
      id.startsWith(r.school) &&
      ((e.poison ?? 0) >= 4 || (e.hit ?? 0) >= 13 || (e.guard ?? 0) >= 13 || e.rupture)
    );
  });
  if (desired && r.deck.length < 18) return desired;
  const refine = r.deck.find(
    (id) => !r.upgrades.includes(id) && (CARD[id].effect.hit || CARD[id].effect.poison),
  );
  return refine ? `refine:${refine}` : 'rest';
}
export function campaign(
  school: School,
  seed: number,
  target = 48,
  decide: (r: Run) => Move = choose,
  ascension = 0,
) {
  const c = freshCareer(),
    r = makeRun(school, 'campaign', seed, 0, ascension);
  let actions = 0;
  while (actions++ < 16000 && !['lost', 'won'].includes(r.status) && r.stage < target) {
    if (r.status === 'battle') apply(r, decide(r));
    else if (r.status === 'reward') {
      collect(r, c);
      revise(r, revision(r));
    } else if (r.status === 'chapter') continueChapter(r);
  }
  collect(r, c);
  finish(r, c);
  return { r, c, actions };
}
export function reach(school: School, seed: number, stage: number): { r: Run; c: Career } {
  const result = campaign(school, seed, stage);
  if (result.r.status === 'lost' || result.r.stage !== stage)
    throw Error(
      `Policy could not earn stage ${stage}: ${school}/${seed}/${result.r.stage}/${result.r.status}`,
    );
  return result;
}
