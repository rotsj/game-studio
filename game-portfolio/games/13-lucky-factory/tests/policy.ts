import {
  SYMBOLS,
  addMachine,
  chooseDraft,
  machineOffers,
  offers,
  payout,
  removeSymbol,
  skipDraft,
  spin,
  starter,
  continueEndless,
  type Factory,
  type Family,
} from '../src/factory';
const score = (f: Factory) => {
  const x = structuredClone(f);
  x.board = x.bag.slice(0, 12).map((p) => p.uid);
  let total = 0;
  for (let i = 0; i < 4; i++) {
    total += payout(x).amount;
    x.spins++;
  }
  return total;
};
export function choose(f: Factory, preference: Family = 'gear') {
  if (f.drafts) {
    const base = score(f);
    const choices = offers(f)
      .map((s) => {
        const c = structuredClone(f);
        if (!chooseDraft(c, s.id)) return { id: s.id, score: -Infinity };
        c.board = c.bag.slice(-12).map((p) => p.uid);
        const b = c.bag;
        c.bag = [...b.slice(-12), ...b.slice(0, -12)];
        return { id: s.id, score: score(c) + (s.family === preference ? 3 : 0) };
      })
      .sort((a, b) => b.score - a.score);
    if (choices[0].score >= base || f.bag.length < 12) chooseDraft(f, choices[0].id);
    else skipDraft(f);
    if (f.drafts) skipDraft(f);
  }
  if (f.machineCredits) {
    const choices = machineOffers(f)
      .flatMap((m) =>
        Array.from({ length: f.machines.length < 4 ? 1 : 4 }, (_, replace) => {
          const c = structuredClone(f);
          addMachine(c, m.id, replace);
          return { id: m.id, replace, score: score(c) };
        }),
      )
      .sort((a, b) => b.score - a.score);
    if (choices[0] && choices[0].score > score(f)) addMachine(f, choices[0].id, choices[0].replace);
    else skipDraft(f);
  }
  if (f.removals && f.bag.length > 12) {
    const base = score(f),
      choices = f.bag
        .map((p) => {
          const c = structuredClone(f);
          removeSymbol(c, p.uid);
          return { uid: p.uid, score: score(c) };
        })
        .sort((a, b) => b.score - a.score);
    if (choices[0].score >= base) removeSymbol(f, choices[0].uid);
  }
}
export function play(seed: number, scenario = 0, kit = 0, preference: Family = 'gear') {
  const f = starter(kit, seed, scenario);
  for (let i = 0; i < 90 && f.status === 'active'; i++) {
    choose(f, preference);
    spin(f);
  }
  return f;
}
export { SYMBOLS, continueEndless };
