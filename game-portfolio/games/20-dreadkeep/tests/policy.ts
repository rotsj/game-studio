import type { ReplayAction } from '../src/replay';
import { TOOL } from '../src/content';
import {
  available,
  buildCost,
  buyRank,
  canPlace,
  cast,
  createRun,
  freshCareer,
  place,
  release,
  reward,
  specialize,
  step,
  type Career,
  type Run,
} from '../src/rules';
export function prepare(c: Career, style = 'balanced') {
  const wanted =
    style === 'creatures'
      ? ['warden', 'hexmoth', 'medic', 'duelist', 'acid', 'frost', 'meteor', 'nova']
      : style === 'machines'
        ? [
            'chain',
            'acid',
            'scythe',
            'frost',
            'web',
            c.unlocked >= 25 ? 'prism' : 'arrow',
            'meteor',
            'nova',
          ]
        : ['chain', 'acid', 'scythe', 'frost', 'hexmoth', 'duelist', 'meteor', 'nova'];
  c.loadout = wanted.filter((id) => available(c).some((t) => t.id === id));
  for (const t of available(c))
    if (
      c.loadout.length < 8 &&
      !c.loadout.includes(t.id) &&
      ['teeth', 'ember', 'web'].includes(t.id)
    )
      c.loadout.push(t.id);
  for (let r = 0; r < 4; r++)
    for (const id of c.loadout) if ((c.ranks[id] ?? 0) === r) buyRank(c, id);
  for (const id of c.loadout) if (c.branches[id] === undefined) specialize(c, id, 0);
}
export function plan(g: Run) {
  const choices: { id: string; floor: number; x: number; priority: number }[] = [];
  for (let floor = 0; floor < g.stage.floors; floor++)
    for (let x = 0; x < 6; x++)
      for (const id of g.loadout) {
        const t = TOOL[id];
        if (t.surface === 'manual' || canPlace(g, id, floor, x)) continue;
        const count = g.fixtures.filter((f) => f.floor === floor && f.id === id).length;
        const nf = g.fixtures.filter((f) => f.floor === floor).length;
        const entry = floor === g.stage.entry || floor === 0;
        let priority = (entry ? (floor > 0 ? 67 : 50) : 25 - floor * 2) - nf * 4 - count * 20;
        if (t.surface === 'ceiling') priority += x === 2 || x === 3 ? 10 : 0;
        if (t.surface === 'wall') priority += x === (g.stage.ladder[floor] === 5 ? 5 : 0) ? 8 : 0;
        if (t.surface === 'minion') priority += x === 3 ? 8 : -8;
        if (['acid', 'frost'].includes(id)) priority += 6;
        if (
          ['meteor', 'nova'].some((m) => g.loadout.includes(m)) &&
          g.phase === 'wave' &&
          g.fear < buildCost(g, id) + 40
        )
          continue;
        choices.push({ id, floor, x, priority });
      }
  return choices.sort((a, b) => b.priority - a.priority)[0];
}
export function defend(
  g: Run,
  maxSeconds = 900,
  style = 'balanced',
  observe?: (action: ReplayAction) => void,
) {
  let steps = 0;
  while (['build', 'wave'].includes(g.phase) && steps++ < maxSeconds * 10) {
    if (style !== 'idle') {
      if (g.phase === 'build' || steps % 10 === 0) {
        for (let k = 0; k < 4; k++) {
          const choice = plan(g);
          if (!choice) break;
          if (place(g, choice.id, choice.floor, choice.x))
            observe?.({ kind: 'place', id: choice.id, floor: choice.floor, x: choice.x });
        }
      }
      if (g.phase === 'wave')
        for (const id of g.loadout.filter((id) => TOOL[id].surface === 'manual')) {
          const fs = Array.from({ length: g.stage.floors }, (_, floor) => ({
            floor,
            heroes: g.heroes.filter((h) => h.floor === floor && h.hp > 0),
          })).sort(
            (a, b) =>
              b.heroes.length +
              b.floor * 2 * Number(b.heroes.length > 0) +
              b.heroes.filter((h) => h.carrier).length * 100 -
              (a.heroes.length +
                a.floor * 2 * Number(a.heroes.length > 0) +
                a.heroes.filter((h) => h.carrier).length * 100),
          );
          const best = fs[0];
          if (
            best.heroes.length >= (id === 'nova' ? 3 : 2) ||
            best.heroes.some((h) => h.carrier || h.kind.startsWith('boss'))
          )
            if (cast(g, id, best.floor)) observe?.({ kind: 'cast', id, floor: best.floor });
        }
    }
    if (g.phase === 'build' && release(g)) observe?.({ kind: 'release' });
    step(g, 0.1);
  }
  return {
    phase: g.phase,
    time: g.time,
    steps,
    fixtures: g.fixtures.length,
    kills: g.stats.kills,
    spent: g.stats.spent,
    fear: Math.floor(g.fear),
    crown: g.crown,
  };
}
export function campaign(style = 'balanced', limit = 90) {
  const c = freshCareer();
  const rows = [];
  for (let i = 0; i < limit; i++) {
    prepare(c, style);
    let g = createRun(c, i);
    let outcome = defend(g);
    const firstAttempt = { ...outcome };
    let coins = reward(c, g);
    if (g.phase !== 'won' && style !== 'balanced') {
      prepare(c, 'balanced');
      g = createRun(c, i);
      outcome = defend(g);
    }
    coins += g.rewarded ? 0 : reward(c, g);
    rows.push({
      stage: i,
      ...outcome,
      firstAttempt,
      loadout: g.loadout,
      coins,
      bank: c.coins,
      ranks: Object.values(c.ranks).reduce((a, b) => a + b, 0),
    });
    if (g.phase !== 'won') break;
  }
  return { c, rows };
}
