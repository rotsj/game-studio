import { it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import {
  currentCard,
  choose,
  chooseLegacy,
  eligibleEndings,
  newReign,
  nextEra,
  successor,
  policy,
  validReign,
} from '../src/rules';
const routes: Record<string, string[]> = {
  'garden-republic': ['living-grove', 'assembly-compact'],
  'water-crown': ['chartered-water', 'crown-veto'],
  'mercy-ledger': ['care-houses'],
  'fortress-spring': ['border-fort', 'guarded-grain'],
  'paper-constellation': ['free-press', 'open-future'],
  'brass-compact': ['worker-looms', 'assembly-compact'],
  'salt-league': ['harbour-league', 'orchard-peace'],
  'candle-law': ['open-bells', 'quarantine-law'],
  'heir-of-questions': ['rowan-succession', 'youth-seat'],
  'council-dawn': ['council-succession', 'open-debates'],
  'quiet-harbour': ['naval-charter'],
  'many-voices': ['many-vigil'],
  'iron-calendar': ['iron-legacy', 'master-looms'],
  'open-table': ['shared-grain', 'common-canal'],
  'unfinished-city': [],
};
it('reaches every non-fatal legacy through 120 legal decisions, preserving dynasty setbacks', () => {
  const rows = [];
  for (const [ending, flags] of Object.entries(routes)) {
    const r = newReign(44);
    for (let n = 0; n < 150 && r.status !== 'won'; n++) {
      if (r.status === 'dead') {
        successor(r);
        continue;
      }
      if (r.status === 'era') {
        nextEra(r);
        continue;
      }
      const c = currentCard(r);
      const side = flags.includes(c.left.flag ?? '')
        ? 'left'
        : flags.includes(c.right.flag ?? '')
          ? 'right'
          : policy(r);
      choose(r, side);
    }
    expect(r.status, ending).toBe('won');
    expect(r.choices).toBe(120);
    expect(eligibleEndings(r), ending).toContain(ending);
    expect(chooseLegacy(r, ending)).toBe(true);
    expect(r.ending).toBe(ending);
    expect(validReign(r)).toBe(true);
    rows.push({
      ending,
      years: r.year,
      choices: r.choices,
      deaths: r.deaths,
      flags: r.flags,
      history: r.history,
    });
  }
  writeFileSync('evidence/legacy-routes.json', JSON.stringify(rows, null, 2));
});
it('does not grant a legacy whose civic promises were not earned', () => {
  const r = newReign();
  expect(chooseLegacy(r, 'garden-republic')).toBe(false);
  while (r.status === 'court') choose(r, 'right');
  expect(r.status).toBe('dead');
  expect(eligibleEndings(r)).toEqual(['crown-of-ash']);
});
it('endless mode legally opens a second century and keeps debts and relationships', () => {
  const r = newReign(1, 'endless');
  for (let i = 0; i < 260 && r.cycle < 2; i++) {
    if (r.status === 'dead') successor(r);
    else if (r.status === 'era') nextEra(r);
    else choose(r, policy(r));
  }
  expect(r.cycle).toBe(2);
  expect(r.choices).toBe(240);
  expect(r.flags.length).toBeGreaterThan(20);
  expect(r.fulfilled).toBeGreaterThan(20);
  expect(validReign(r)).toBe(true);
});
