import { describe, it, expect } from 'vitest';
import { fresh, CairnPhysics, config, adaptedPlan, trials, valid } from '../src/rules';
describe('Matter cairn', () => {
  it('uses a dynamic body and serializes it', () => {
    const p = new CairnPhysics(fresh());
    p.drop(210, 0);
    for (let i = 0; i < 20; i++) p.step();
    expect(p.stones).toHaveLength(1);
    expect(p.snapshot().bodies).toHaveLength(1);
  });
  it('loses stones dropped outside plinth', () => {
    const p = new CairnPhysics(fresh());
    p.drop(395, 0);
    for (let i = 0; i < 500; i++) p.step();
    expect(p.stones.length).toBe(0);
  });
  it('does not let the old centered-drop policy solve the authored families', () => {
    let failedFamilies = 0;
    for (let trial = 1; trial <= trials.length; trial++) {
      const p = new CairnPhysics(fresh(trial));
      const c = config(trial);
      expect(c.stones).toBeGreaterThanOrEqual(c.target);
      for (let n = 0; n < c.target; n++) {
        p.drop(210 + (n % 2 ? 5 : -5), 0);
        for (let frame = 0; frame < 500; frame++) p.step();
      }
      if (p.state.ended !== 'won') failedFamilies++;
      p.dispose();
    }
    expect(failedFamilies).toBeGreaterThan(8);
  }, 30000);
  it('has a verified adapted player-input plan for every authored trial', () => {
    for (let trial = 1; trial <= trials.length; trial++) {
      const p = new CairnPhysics(fresh(trial));
      for (const [x, angle] of adaptedPlan(trial)) {
        p.drop(x, angle);
        for (let frame = 0; frame < 650 && !p.state.ended; frame++) p.step();
      }
      expect(p.state.ended, `trial ${trial}: ${config(trial).title}`).toBe('won');
      p.dispose();
    }
  }, 30000);
});

it('restores wide first-trial stones with finite physical state', () => {
  const p = new CairnPhysics(fresh());
  p.drop(210, 0.1);
  for (let i = 0; i < 20; i++) p.step();
  const snapshot = structuredClone(p.snapshot());
  expect(valid(snapshot)).toBe(true);
  const restored = new CairnPhysics(snapshot);
  expect(restored.snapshot().bodies[0].w).toBe(snapshot.bodies[0].w);
  expect(valid({ ...snapshot, bodies: [{ ...snapshot.bodies[0], av: NaN }] })).toBe(false);
  p.dispose();
  restored.dispose();
});
it('exhausting off-plinth drops fails and never anchors stones', () => {
  const p = new CairnPhysics(fresh());
  for (let i = 0; i < 8; i++) {
    p.drop(400, 0.6);
    for (let n = 0; n < 600; n++) p.step();
  }
  expect(p.state.ended).toBe('lost');
  expect(p.stones.every((b) => !b.isStatic)).toBe(true);
  p.dispose();
});
