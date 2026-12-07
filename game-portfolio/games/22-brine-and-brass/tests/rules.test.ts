import { describe, it, expect } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  COMMISSIONS,
  RIGS,
  SPECIES,
  REGION_RULES,
  REGIONS,
  start,
  step,
  steer,
  release,
  redive,
  turn,
  cargo,
  current,
  progress,
  modifiers,
  buy,
  equip,
  settle,
  valid,
  fallback,
  contentFingerprint,
  dailySeed,
  comboMultiplier,
  safeReturnBonus,
} from '../src/rules';
import { voyage, career } from './policy';
describe('visible sea, banked progress and rig tradeoffs', () => {
  it('ships six current grammars,36behaving species,48functional warrants and18sidegrades', () => {
    expect(REGIONS).toHaveLength(6);
    expect(SPECIES).toHaveLength(36);
    expect(new Set(SPECIES.map((s) => s.shape)).size).toBe(6);
    expect(COMMISSIONS).toHaveLength(48);
    expect(new Set(COMMISSIONS.map((c) => c.kind)).size).toBe(4);
    expect(RIGS).toHaveLength(18);
    for (const r of RIGS) {
      expect(Object.values(r.mod).length).toBeGreaterThanOrEqual(2);
      expect(r.detail).toContain(';');
    }
  });
  it('actual generated fish positions are deterministic and diverse, not unused fingerprints', () => {
    expect(start(77, 0)).toEqual(start(77, 0));
    expect(new Set(Array.from({ length: 80 }, (_, i) => contentFingerprint(i))).size).toBe(80);
    for (let region = 0; region < 6; region++) {
      const r = start(99, region);
      expect(new Set(r.fish.map((f) => f.species)).size).toBe(6);
      expect(r.fish.every((f) => f.depth < REGION_RULES[region].depth)).toBe(true);
    }
  });
  it('all six current profiles produce distinct physical line paths', () => {
    const paths = REGIONS.map((_, region) => {
      const r = start(1, region);
      const xs = [];
      for (let n = 0; n < 100; n++) {
        steer(r, 0.5);
        step(r);
        xs.push(r.line.toFixed(4));
      }
      return xs.join(',');
    });
    expect(new Set(paths).size).toBe(6);
  });
  it('fish only hook through spatial alignment and capacity cannot be exceeded', () => {
    const r = start(1, 0);
    r.fish = [{ id: 0, species: 0, depth: 0.5, x: 0.5, phase: 0, taken: false }];
    step(r);
    expect(r.catches.length).toBe(1);
    const missed = start(1, 0);
    missed.line = missed.target = 0.05;
    missed.fish = [{ id: 0, species: 0, depth: 0.5, x: 0.9, phase: 0, taken: false }];
    step(missed);
    expect(missed.catches).toHaveLength(0);
    expect(cargo(r)).toBeLessThanOrEqual(r.gear.capacity);
  });
  it('banks each specimen at its earned combo value and breaks a chain on a miss', () => {
    const r = start(1, 0);
    r.fish = [
      { id: 0, species: 0, depth: 0.3, x: 0.5, phase: 0, taken: false },
      { id: 1, species: 1, depth: 0.7, x: 0.5, phase: 0, taken: false },
    ];
    step(r);
    expect(r.catchCombo).toBe(2);
    expect(r.bestCatchCombo).toBe(2);
    expect(r.catches[1].value).toBe(Math.round(SPECIES[1].value * 2 * 1.25));
    expect(comboMultiplier(12)).toBe(3);
    r.fish = [{ id: 2, species: 2, depth: r.depth + 0.2, x: 0.9, phase: 0, taken: false }];
    step(r);
    expect(r.catchCombo).toBe(0);
    const stored = r.catches[0].value!;
    expect(stored).toBe(SPECIES[0].value);
  });
  it('pays a safe-return bonus only for cool, intact stage exits', () => {
    const r = start(1, 0);
    r.phase = 'landed';
    r.integrity = 80;
    r.tension = 20;
    r.bestCatchCombo = 3;
    r.maxDepth = 20;
    r.catches.push({ species: 0, weight: 1, damaged: false, value: 24 });
    expect(safeReturnBonus(r)).toBe(32);
    r.tension = 29;
    expect(safeReturnBonus(r)).toBe(0);
    r.tension = 0;
    r.catches = [];
    expect(safeReturnBonus(r)).toBe(0);
  });
  it('migrates a legacy version-2 expedition during play and banking', () => {
    const s = fallback();
    const r = start(1, 0);
    r.fish = [{ id: 0, species: 0, depth: 0.3, x: 0.5, phase: 0, taken: false }];
    delete (r as Partial<typeof r>).catchCombo;
    delete (r as Partial<typeof r>).bestCatchCombo;
    s.run = r;
    expect(valid(s)).toBe(true);
    step(r);
    expect(r.catchCombo).toBe(1);
    expect(r.bestCatchCombo).toBe(1);
    r.phase = 'landed';
    r.maxDepth = 20;
    const credits = settle(s);
    expect(credits).toBeGreaterThan(0);
  });
  it('species have real tension, line, repair and weight consequences', () => {
    const rows = SPECIES.slice(0, 6).map((s) => {
      const r = start(1, 0);
      r.integrity = 50;
      r.tension = 20;
      r.fish = [{ id: 0, species: s.id, depth: 0.5, x: 0.5, phase: 0, taken: false }];
      step(r);
      return r;
    });
    expect(rows[1].line).toBeGreaterThan(0.6);
    expect(rows[2].tension).toBe(2);
    expect(rows[3].tension).toBe(38);
    expect(rows[4].integrity).toBe(57);
    expect(cargo(rows[5])).toBe(3);
  });
  it('constant reeling loses a real full-depth haul; tension-aware input lands it', () => {
    const r = voyage(5, 5).r;
    expect(r.phase).toBe('landed');
    const doomed = start(5, 5);
    turn(doomed);
    doomed.depth = REGION_RULES[5].depth;
    for (let n = 0; n < 500 && doomed.phase === 'ascent'; n++) step(doomed, true);
    expect(doomed.phase).toBe('lost');
  });
  it('release, salvage, tag and depth warrants inspect different earned facts', () => {
    const r = voyage(3, 0).r;
    expect(progress(r, COMMISSIONS[0])).toBe(new Set(r.tagged).size);
    expect(progress(r, COMMISSIONS[1])).toBeGreaterThan(0);
    expect(progress(r, COMMISSIONS[2])).toBe(0);
    release(r);
    expect(progress(r, COMMISSIONS[2])).toBe(1);
    expect(progress(r, COMMISSIONS[3])).toBeGreaterThan(70);
  });
  it('a redive carries the actual haul and risk; only banking commits it once', () => {
    const s = fallback(),
      r = voyage(2, 0).r;
    s.run = r;
    const next = redive(r)!;
    expect(next.catches).toEqual(r.catches);
    expect(next.chain).toBe(2);
    expect(next.gear.heat).toBeGreaterThan(r.gear.heat);
    expect(next.integrity).toBe(r.integrity - 12);
    turn(next);
    step(next);
    expect(next.phase).toBe('landed');
    expect(redive(next)).toBe(null);
    r.integrity = 12;
    expect(redive(r)).toBe(null);
    expect(s.credits).toBe(75);
    const earned = settle(s);
    expect(earned).toBeGreaterThan(0);
    expect(settle(s)).toBe(0);
    expect(redive(r)).toBe(null);
  });
  it('a lost or unfinished expedition cannot bank or farm rewards', () => {
    const s = fallback();
    s.run = start(1, 0);
    expect(settle(s)).toBe(0);
    s.run.phase = 'lost';
    expect(settle(s)).toBe(0);
    expect(s.credits).toBe(75);
  });
  it('one rig per slot changes simulation and cannot be purchased twice', () => {
    const s = fallback();
    expect(buy(s, 17)).toBe(false);
    expect(buy(s, 0)).toBe(true);
    expect(buy(s, 0)).toBe(false);
    s.credits = 500;
    buy(s, 1);
    expect(s.loadout).toEqual([1]);
    equip(s, 0);
    expect(s.loadout).toEqual([0]);
    expect(modifiers([0]).capacity).toBeLessThan(modifiers([]).capacity);
    expect(modifiers([0]).radius).toBeGreaterThan(modifiers([]).radius);
  });
  it('strict saves reject malformed and incompatible state', () => {
    const s = fallback();
    expect(valid(s)).toBe(true);
    s.run = start(1, 0);
    expect(valid(s)).toBe(true);
    for (const patch of [
      { version: 1 },
      { credits: NaN },
      { unlocked: 7 },
      { loadout: [17] },
      { run: {} },
      { settings: { music: true } },
      { stats: {} },
    ])
      expect(valid({ ...s, ...patch })).toBe(false);
  });
  it('every warrant has a legally landed solution without gifted rigs or inventory', () => {
    const rows = COMMISSIONS.map((c) => {
      let result;
      for (let seed = 1; seed <= 50; seed++) {
        const v = voyage(seed, c.region, c.id);
        if (v.r.phase === 'landed' && progress(v.r, c) >= c.goal) {
          result = {
            id: c.id,
            seed,
            region: c.region,
            kind: c.kind,
            actions: v.actions,
            catches: v.r.catches.length,
            progress: progress(v.r, c),
            goal: c.goal,
          };
          break;
        }
      }
      return result ?? { id: c.id, failed: true };
    });
    mkdirSync('evidence', { recursive: true });
    writeFileSync('evidence/warrant-solutions.json', JSON.stringify(rows, null, 2));
    expect(rows.filter((r) => 'failed' in r)).toEqual([]);
  });
  it('all region permits unlock through actual sequential banked voyages', () => {
    const s = career();
    expect(s.unlocked).toBe(5);
    expect(s.completed.length).toBe(12);
    expect(s.stats.dives).toBe(12);
    expect(s.credits).toBeGreaterThan(75);
    expect(valid(s)).toBe(true);
  });
  it('daily seeds are date-stable and free of career equipment', () => {
    const seed = dailySeed('2026-11-30');
    expect(seed).toBe(dailySeed('2026-11-30'));
    expect(seed).not.toBe(dailySeed('2026-12-01'));
    expect(start(seed, seed % 6, [], (seed % 6) * 8, 'daily').gear).toEqual(modifiers([]));
  });
  it('all regions survive broad legal steering policies across many seeds', () => {
    const rows = REGIONS.flatMap((_, region) =>
      Array.from({ length: 30 }, (_, n) => {
        const { r } = voyage(n + 1, region);
        return {
          region,
          seed: n + 1,
          landed: r.phase === 'landed',
          catches: r.catches.length,
          depth: r.maxDepth,
          current: current(r),
        };
      }),
    );
    writeFileSync('evidence/expeditions.json', JSON.stringify(rows, null, 2));
    expect(rows.every((r) => r.landed)).toBe(true);
    expect(rows.filter((r) => r.catches >= 2).length).toBeGreaterThan(160);
  });
});

it('reading visible specimens and avoiding shear outperforms a centered line', () => {
  let adapted = 0,
    centered = 0;
  for (let region = 0; region < 6; region++)
    for (let seed = 1; seed <= 20; seed++) {
      const a = voyage(seed, region, region * 8, [], 'catalogue').r;
      if (a.phase === 'landed') adapted += a.tagged.length;
      const b = start(seed, region);
      for (let n = 0; n < 1500 && !['landed', 'lost'].includes(b.phase); n++) {
        steer(b, 0.5);
        step(b, b.phase === 'ascent' && b.tension < 65);
      }
      if (b.phase === 'landed') centered += b.tagged.length;
    }
  writeFileSync(
    'evidence/policy-comparison.json',
    JSON.stringify({ trials: 120, adaptiveTagged: adapted, centeredTagged: centered }),
  );
  expect(adapted).toBeGreaterThan(centered * 1.5);
});
