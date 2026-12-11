import {
  cards,
  play,
  endTurn,
  reward,
  route,
  boss,
  bossIndex,
  intent,
  type Run,
} from '../src/rules.ts';
export function chooseAction(
  r: Run,
  aware = true,
): { kind: 'play' | 'end' | 'reward' | 'route'; id: string } {
  const c = (id: string) => cards.find((c) => c.id === id)!;
  if (r.phase === 'reward') {
    const value = (id: string) => {
      const x = c(id);
      return (
        (x.attack ?? 0) * 1.1 +
        (x.heal ?? 0) * 0.7 +
        (x.block ?? 0) * 0.7 +
        (x.poison ?? 0) * 2 +
        (x.weak ?? 0) * 1.8 +
        (x.scout ?? 0) * 0.7 +
        (x.thorns ?? 0) * 1.2 -
        x.cost
      );
    };
    return { kind: 'reward', id: [...r.offered].sort((a, b) => value(b) - value(a))[0] };
  }
  if (r.phase === 'route')
    return { kind: 'route', id: aware && r.spirit > 28 ? 'ridge' : 'shelter' };
  const score = (id: string) => {
    const x = c(id),
      p = boss(r) ? bossIndex(r) : -1,
      attack =
        (x.attack ?? 0) *
        (aware && p === 3 && r.league < 3 ? 0 : aware && p === 0 && r.guard < 4 ? 0.5 : 1),
      block = Math.min(x.block ?? 0, Math.max(0, intent(r) - r.guard)),
      heal = Math.min(x.heal ?? 0, 32 - r.spirit);
    return (
      attack * 1.5 +
      heal * 1.8 +
      block * (r.spirit < 12 ? 1.8 : 0.9) +
      (aware && p === 2 ? 0 : (x.poison ?? 0) * 2) +
      (x.thorns ?? 0) * 1.6 +
      (x.energy ?? 0) * 4 +
      (x.draw ?? 0) * 1.3 +
      (x.weak ?? 0) * (aware && p === 1 && !r.weak ? 4 : 1) +
      (x.scout ?? 0) * (aware && p === 3 && r.league < 3 ? 5 : !boss(r) ? 1.6 : 0.1) +
      // A new family advances the Bloom weave; its completion is worth a decisive swing.
      (aware && !r.chain.includes(x.kind) ? (r.chain.length === 2 ? 15 : 5) : 0) +
      (aware && p === 0 && r.guard < 4 ? Math.min(x.block ?? 0, 4 - r.guard) * 2 : 0) -
      (aware && p === 1 && !r.weak && x.attack ? Math.max(0, 2 - r.guard) * 3 : 0) -
      x.cost
    );
  };
  const hand = r.hand.filter((id) => c(id).cost <= r.energy).sort((a, b) => score(b) - score(a));
  if (hand.length && score(hand[0]) > 0) return { kind: 'play', id: hand[0] };
  return { kind: 'end', id: '' };
}
export function policy(r: Run, aware = true) {
  const a = chooseAction(r, aware);
  return a.kind === 'play'
    ? play(r, a.id)
    : a.kind === 'end'
      ? endTurn(r)
      : a.kind === 'reward'
        ? reward(r, a.id)
        : route(r, a.id as 'ridge' | 'shelter');
}
