import { describe, it, expect } from 'vitest';
import {
  HOLES,
  TECHNIQUES,
  legalPlan,
  medal,
  shot,
  simulate,
  tick,
  type Hole,
  type Ball,
} from '../src/rules';
const plain = (terrain: 'fairway' | 'water' | 'bank' = 'fairway'): Hole => ({
  id: 99,
  terrain,
  tee: 160,
  cup: 160,
  par: 3,
  wind: 0,
  gate: 0,
  teeY: 370,
  cupY: 60,
  zones: [{ kind: 'fairway', x: 18, y: 24, w: 284, h: 382 }],
  gates: [],
  alt: { x: 160, y: 370 },
});
describe('switchback physics', () => {
  it('contains 48 holes across six physical families', () => {
    expect(HOLES).toHaveLength(48);
    expect(new Set(HOLES.map((h) => h.terrain)).size).toBe(6);
    expect(TECHNIQUES).toHaveLength(6);
  });
  it('keeps shots deterministic and terrain-sensitive', () => {
    const a = simulate(HOLES[0], 0.4, 0.8, 'draw'),
      b = simulate(HOLES[8], 0.4, 0.8, 'draw');
    expect(a.x).not.toBe(b.x);
  });
  it('grades three medal goals', () => {
    expect(medal(HOLES[0], HOLES[0].par)).toBe('gold');
    expect(medal(HOLES[0], HOLES[0].par + 2)).toBe('bronze');
  });
  it('certifies every standard and alternate tee with the starter bag and real cup capture', () => {
    for (const h of HOLES)
      for (const alt of [false, true]) {
        const p = legalPlan(h, ['draw', 'punch', 'bank'], alt, 7);
        expect(p.won, `${h.id} ${alt ? 'alt' : 'tee'}`).toBe(true);
        expect(p.strokes).toBeGreaterThan(0);
        expect(p.strokes).toBeLessThanOrEqual(7);
      }
  });
  it('permits a full circle of aiming and a second shot from the actual resting lie', () => {
    const h = plain(),
      first = simulate(h, Math.PI, 0.22, 'brake');
    expect(first.resting).toBe(true);
    const second = shot(h, -Math.PI / 2, 0.2, 'draw', first);
    expect(second.x).toBeCloseTo(first.x);
    expect(second.vx).toBeLessThan(0);
  });
  it('skips one continuous water crossing, then drowns on a second crossing', () => {
    const h = plain('water');
    h.zones.push(
      { kind: 'water', x: 80, y: 260, w: 160, h: 28 },
      { kind: 'water', x: 80, y: 150, w: 160, h: 28 },
    );
    const b = shot(h, 0, 0.7, 'skip');
    for (let i = 0; i < 500 && !b.wet && !b.resting; i++) tick(b, h, 'skip', i / 60);
    expect(b.last).toBe('skip');
    expect(b.wet).toBe(true);
  });
  it('rests without draw or windcut creep', () => {
    const h = plain();
    const b = shot(h, 0, 0.08, 'draw');
    for (let i = 0; i < 1200 && !b.resting; i++) tick(b, h, 'draw', i / 60);
    expect(b.resting).toBe(true);
    const x = b.x;
    for (let i = 0; i < 60; i++) tick(b, h, 'draw', i);
    expect(b.x).toBe(x);
  });
  it('banks only against clay geometry and moving gates reflect a ball', () => {
    const h = plain('bank');
    h.zones.push({ kind: 'bank', x: 18, y: 24, w: 25, h: 382 });
    const b: Ball = { ...shot(h, -Math.PI / 2, 0.5, 'bank'), x: 42, y: 200, vx: -4, vy: 0 };
    tick(b, h, 'bank');
    expect(b.vx).toBeGreaterThan(0);
    h.gates = [{ x: 160, y: 190, axis: 'x', span: 0, speed: 1 }];
    const g: Ball = { ...shot(h, 0, 0.3, 'draw'), x: 160, y: 190, vx: 0, vy: 3 };
    tick(g, h, 'draw');
    expect(g.vy).toBeLessThan(0);
  });
});
