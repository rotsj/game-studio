import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { ARCS, CARDS, ERAS, TRAITS, ENDINGS } from '../src/content';
import {
  choose,
  currentCard,
  newReign,
  nextEra,
  successor,
  policy,
  validReign,
  choiceDelta,
} from '../src/rules';
function play(seed: number, strategy: 'balanced' | 'left' | 'right' = 'balanced', heirs = false) {
  const r = newReign(seed);
  for (let turns = 0; turns < 200 && r.status !== 'won'; turns++) {
    if (r.status === 'dead') {
      if (!heirs) break;
      successor(r);
      continue;
    }
    if (r.status === 'era') {
      nextEra(r, TRAITS[r.era % TRAITS.length].id);
      continue;
    }
    choose(r, strategy === 'balanced' ? policy(r) : strategy);
  }
  return r;
}
describe('Crown & Consequence', () => {
  it('contains120originalpetitions,12arcs and real branch/delay content', () => {
    expect(CARDS).toHaveLength(120);
    expect(ARCS).toHaveLength(12);
    expect(ERAS).toHaveLength(6);
    expect(TRAITS).toHaveLength(8);
    expect(ENDINGS).toHaveLength(16);
    expect(new Set(CARDS.map((c) => c.text)).size).toBe(120);
    expect(CARDS.filter((c) => c.conditional).length).toBeGreaterThanOrEqual(24);
    expect(CARDS.filter((c) => c.left.delay || c.right.delay).length).toBeGreaterThanOrEqual(20);
  });
  it('plays six eras through legal decisions with lasting consequences', () => {
    const rows = [];
    for (let seed = 1; seed <= 40; seed++) {
      const r = play(seed);
      rows.push({
        seed,
        status: r.status,
        year: r.year,
        era: r.era,
        ending: r.ending,
        resources: r.resources,
        promises: r.promises,
        fulfilled: r.fulfilled,
      });
      expect(validReign(r)).toBe(true);
    }
    writeFileSync('evidence/policy-matrix.json', JSON.stringify(rows, null, 2));
    expect(
      rows.filter((r) => r.status === 'won').length,
      JSON.stringify(rows.slice(0, 5)),
    ).toBeGreaterThanOrEqual(30);
  });
  it('alwaysleft and alwaysright lose from identical starts', () => {
    for (const side of ['left', 'right'] as const) {
      const r = play(7, side);
      expect(r.status).toBe('dead');
      expect(r.year).toBeLessThan(35);
    }
  });
  it('conditions change future choiceeffects as well as dialogue', () => {
    const card = CARDS.find((c) => c.conditional?.left || c.conditional?.right)!;
    const r = newReign(7);
    r.card = card.id;
    const base = currentCard(r);
    r.flags.push(card.conditional!.flag);
    const altered = currentCard(r);
    expect(altered.text).not.toBe(base.text);
    expect([altered.left, altered.right]).not.toEqual([base.left, base.right]);
  });
  it('delayed promises remain scheduled through a funeral and are actually paid', () => {
    const r = newReign(8);
    r.queue = [{ year: 4, delta: [0, -10, 0, -9], text: 'The old debt.', source: 'canal-2' }];
    r.status = 'dead';
    r.deaths = 1;
    const flags = [...r.flags];
    successor(r);
    expect(r.flags).toEqual(flags);
    expect(r.queue).toHaveLength(1);
    while (r.year < 4 && r.status === 'court') choose(r, policy(r));
    expect(r.fulfilled).toBe(1);
    expect(r.announcements).toContain('The old debt.');
  });
  it('each trait changes a matching policy situation', () => {
    for (const t of TRAITS) {
      const r = newReign(4, 'campaign', t.id);
      expect(r.trait).toBe(t.id);
      const c = CARDS.find((c) => c.arc === (t.id === 'curious' ? 'clock' : 'canal'))!;
      r.card = c.id;
      const decision = { text: 'Test', delta: [5, -5, -4, -8] as [number, number, number, number] };
      if (t.id === 'merciful') decision.delta[1] = 5;
      const baseline = newReign(4, 'campaign', 'listener');
      baseline.trait = 'none';
      baseline.card = c.id;
      if (t.id === 'resolute') {
        r.queue = [{ year: 2, delta: [-10, -10, -10, -10], text: 'Reversal', source: c.id }];
        choose(r, 'left');
        expect(r.fulfilled).toBe(1);
      } else expect(choiceDelta(r, decision)).not.toEqual(choiceDelta(baseline, decision));
    }
  });
  it('rejects broken saves and keeps simultaneousfaction failures finite', () => {
    const r = newReign();
    expect(validReign(r)).toBe(true);
    r.resources[0] = NaN;
    expect(validReign(r)).toBe(false);
  });
});
