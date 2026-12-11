import { describe, expect, it } from 'vitest';
import { bank, cases, componentReady, deduce, fresh, inspect, stageRule, toggleRisk } from '../src/sim/cases';

describe.each(cases.map((dossier, index) => ({ index, dossier })))('index card $index', ({ index, dossier }) => {
  it('keeps every gate, wager, integrity loss and bank consistent with the dossier', () => {
    const rule = stageRule(index);
    const start = {...fresh(0,index), started:true, caseIndex:index, integrity:rule.integrity};
    for (const conclusion of dossier.components) {
      for (const missing of conclusion.evidence) {
        const partial = dossier.clues.filter(c=>c.id!==missing).reduce((s,c)=>inspect(s,c.id),start);
        expect(componentReady(partial,conclusion.id)).toBe(false);
        expect(deduce(partial,conclusion.id,conclusion.answer)).toBe(partial);
      }
      const ready = conclusion.evidence.reduce((s,id)=>inspect(s,id),start);
      expect(componentReady(ready,conclusion.id)).toBe(true);
      const wager = toggleRisk(ready);
      expect(bank(deduce(wager,conclusion.id,conclusion.answer))).toMatchObject({score:rule.baseScore*2,stake:0,chain:0,risk:false});
      for (const answer of conclusion.choices.filter(c=>c!==conclusion.answer)) {
        expect(deduce(wager,conclusion.id,answer).integrity).toBe(Math.max(0,rule.integrity-2));
        expect(deduce(ready,conclusion.id,answer).integrity).toBe(rule.integrity-rule.firstErrorCost);
      }
    }
  });
});
