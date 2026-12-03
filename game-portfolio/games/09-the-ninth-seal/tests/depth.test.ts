import { describe, expect, it } from 'vitest';
import {
  bank,
  cases,
  deduce,
  fresh,
  inspect,
  migrate,
  reopen,
  stageRule,
  toggleRisk,
  valid,
} from '../src/cases';

const ready = () => {
  let save = { ...fresh(), started: true };
  for (const clue of cases[0].clues) save = inspect(save, clue.id);
  return save;
};

describe('dossier pressure and distinction', () => {
  it('banks a growing chain and never scores the same conclusion twice', () => {
    let save = ready();
    const first = cases[0].components[0];
    save = deduce(save, first.id, first.answer);
    expect(save.stake).toBe(100);
    expect(save.chain).toBe(1);
    expect(deduce(save, first.id, first.answer)).toBe(save);
    save = toggleRisk(save);
    save = deduce(save, cases[0].components[1].id, cases[0].components[1].answer);
    expect(save.stake).toBe(500); // 100 + (2 × 100 × 2)
    save = bank(save);
    expect(save.score).toBe(500);
    expect(save.stake).toBe(0);
    expect(save.chain).toBe(0);
  });

  it('makes a sealed wager capable of ending a near-miss and resets the current dossier on retry', () => {
    let save = ready();
    const [first, second] = cases[0].components;
    save = deduce(save, first.id, first.answer);
    save = bank(save);
    save = toggleRisk(save);
    save = deduce(save, second.id, second.choices.find((choice) => choice !== second.answer)!);
    expect(save.integrity).toBe(1);
    expect(save.failed).toBe(false);
    save = toggleRisk(save);
    save = deduce(save, second.id, second.choices.find((choice) => choice !== second.answer)!);
    expect(save.ended).toBe(true);
    expect(save.failed).toBe(true);
    expect(save.score).toBe(100);
    const retried = reopen(save);
    expect(retried.ended).toBe(false);
    expect(retried.score).toBe(0);
    expect(retried.integrity).toBe(3);
  });

  it('restores a dossier checkpoint on retry so a reopened first conclusion cannot farm score', () => {
    let save = ready();
    const [first, second] = cases[0].components;
    save = deduce(save, first.id, first.answer);
    save = bank(save);
    expect(save.score).toBe(100);
    save = deduce(save, second.id, second.choices.find((choice) => choice !== second.answer)!);
    expect(save.score).toBe(100); // Banking protects a live attempt from ordinary mistakes.
    save = reopen(save);
    expect(save.score).toBe(0);
    for (const clue of cases[0].clues) save = inspect(save, clue.id);
    save = deduce(save, first.id, first.answer);
    save = bank(save);
    expect(save.score).toBe(100);
  });

  it('changes the stage rule every four files and closes with remaining-evidence awards', () => {
    expect(stageRule(0)).toMatchObject({ name: 'Open files', integrity: 3, baseScore: 100 });
    expect(stageRule(4)).toMatchObject({ name: 'Pressure files', integrity: 3, baseScore: 125, firstErrorCost: 2 });
    expect(stageRule(8)).toMatchObject({ integrity: 2, baseScore: 150 });
    let save = { ...fresh(), started: true };
    const needed = new Set(cases[0].components.flatMap((component) => component.evidence));
    for (const id of needed) save = inspect(save, id);
    for (const component of cases[0].components) save = deduce(save, component.id, component.answer);
    expect(save.caseIndex).toBe(1);
    expect(save.score).toBeGreaterThan(600);
    expect(save.lastBonus).toBe(145); // 3 objections × 35 plus two unread records × 20.
  });

  it('carries a clean chain across dossiers so the fifth deduction reaches x5', () => {
    let save = { ...fresh(), started: true };
    for (const clue of cases[0].clues) save = inspect(save, clue.id);
    for (const component of cases[0].components) save = deduce(save, component.id, component.answer);
    expect(save.chain).toBe(3);
    for (const clue of cases[1].clues) save = inspect(save, clue.id);
    save = deduce(save, cases[1].components[0].id, cases[1].components[0].answer);
    expect(save.chain).toBe(4);
    save = deduce(save, cases[1].components[1].id, cases[1].components[1].answer);
    expect(save.chain).toBe(5);
    // The fourth and fifth deductions in the second dossier earn 400 + 500.
    expect(save.stake).toBe(900);
  });

  it('charges two objections for the first wrong conclusion in pressure files', () => {
    let save = { ...fresh(), started: true, caseIndex: 4, integrity: stageRule(4).integrity };
    for (const clue of cases[4].clues) save = inspect(save, clue.id);
    const component = cases[4].components[0];
    save = deduce(save, component.id, component.choices.find((choice) => choice !== component.answer)!);
    expect(save.integrity).toBe(1);
    expect(save.failed).toBe(false);
  });

  it('migrates a structurally valid v4 archive into v5 without discarding its progress', () => {
    const current = { ...fresh(87, 7), started: true, caseIndex: 5, solved: 5, found: ['a'] };
    const { chain, stake, score, integrity, risk, failed, lastBonus, ...legacy } = current;
    void chain;
    void stake;
    void score;
    void integrity;
    void risk;
    void failed;
    void lastBonus;
    const migrated = migrate({ ...legacy, version: 4 });
    expect(valid(migrated)).toBe(true);
    expect(migrated).toMatchObject({ version: 6, best: 87, unlocked: 7, caseIndex: 5, solved: 5 });
  });

  it('rejects saves whose checkpoint exceeds their score or whose failed flag contradicts integrity', () => {
    const save = fresh();
    expect(valid({ ...save, stageStartScore: 1 })).toBe(false);
    expect(valid({ ...save, failed: true, ended: false })).toBe(false);
    expect(valid({ ...save, failed: true, ended: true, integrity: 1 })).toBe(false);
  });
});
