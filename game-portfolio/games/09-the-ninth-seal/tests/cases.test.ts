import { describe, expect, it } from 'vitest';
import { cases, componentReady, deduce, fresh, inspect, migrate, valid } from '../src/cases';

describe('authored archive deductions', () => {
  it('preserves earlier records while retiring incompatible active deductions', () => {
    expect(migrate({ version: 3, best: 87, unlocked: 7, started: true })).toEqual(fresh(87, 7));
    expect(migrate({ version: 2, best: -3, unlocked: 'bad' })).toEqual(fresh());
  });
  it('completes all twelve dossiers through three evidence-backed conclusions each', () => {
    let save = { ...fresh(), started: true };
    for (const dossier of cases) {
      for (const clue of dossier.clues) save = inspect(save, clue.id);
      for (const component of dossier.components) {
        expect(componentReady(save, component.id)).toBe(true);
        save = deduce(save, component.id, component.answer);
      }
    }
    expect(save.ended).toBe(true);
    expect(save.solved).toBe(12);
    expect(save.best).toBe(100);
  });

  it('does not accept an unsupported conclusion and records a contradicted one without deleting partial work', () => {
    let save = { ...fresh(), started: true };
    const [first, second] = cases[0].components;
    expect(deduce(save, first.id, first.answer)).toBe(save);
    for (const id of first.evidence) save = inspect(save, id);
    save = deduce(save, first.id, first.answer);
    expect(save.conclusions[first.id]).toBe(first.answer);
    for (const id of second.evidence) save = inspect(save, id);
    save = deduce(
      save,
      second.id,
      second.choices.find((choice) => choice !== second.answer)!,
    );
    expect(save.mistakes).toBe(1);
    expect(save.conclusions[first.id]).toBe(first.answer);
  });

  it('validates complete component selections and rejects corrupt saves', () => {
    const save = inspect(fresh(), 'a');
    expect(valid(save)).toBe(true);
    expect(valid({ ...save, caseIndex: 99 })).toBe(false);
    expect(valid({ ...save, found: ['missing'] })).toBe(false);
    expect(valid({ ...save, conclusions: { nonsense: 'x' } })).toBe(false);
  });
});

it('requires evidence reasoning instead of a fixed answer-position shortcut', () => {
  const positions = [0, 0, 0];
  for (const dossier of cases) {
    expect(new Set(dossier.clues.map((c) => c.id)).size).toBe(6);
    for (const component of dossier.components) {
      positions[component.choices.indexOf(component.answer)]++;
      expect(component.evidence.length).toBeGreaterThanOrEqual(2);
      expect(component.evidence.every((id) => dossier.clues.some((c) => c.id === id))).toBe(true);
      for (const choice of component.choices.filter((c) => c !== component.answer))
        expect(component.contradictions[choice].length).toBeGreaterThan(15);
    }
  }
  expect(positions.every((count) => count >= 6 && count <= 20)).toBe(true);
});
