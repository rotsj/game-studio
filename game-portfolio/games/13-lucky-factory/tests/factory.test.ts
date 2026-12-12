import { describe, it, expect } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  SYMBOLS,
  MACHINES,
  CONTRACTS,
  SCENARIOS,
  STARTERS,
  starter,
  chooseDraft,
  offers,
  addMachine,
  skipDraft,
  spin,
  validFactory,
  payout,
  removeSymbol,
  continueEndless,
} from '../src/factory';
import { play, choose } from './policy';
describe('factory progression', () => {
  it('enforces earned choices, offered machine slots, and genuine insolvency', () => {
    const f = starter();
    expect(chooseDraft(f, offers(f)[0].id)).toBe(true);
    expect(chooseDraft(f, offers(f)[0].id)).toBe(false);
    expect(addMachine(f, MACHINES[0].id)).toBe(false);
    expect(spin(f)).toBe(true);
    expect(spin(f)).toBe(false);
    const full = starter();
    full.bag = Array.from({ length: 24 }, (_, uid) => ({
      uid,
      id: 'crate-0',
      age: 0,
      stored: 0,
    }));
    full.cash = 0;
    full.contract = 19;
    full.spins = 79;
    full.drafts = 0;
    spin(full);
    expect(full.status).toBe('lost');
  });
  it('contains72behaviorcombinations,40scopedmachines,20contracts,6startersand12scenarios', () => {
    expect(SYMBOLS.length).toBe(72);
    expect(new Set(SYMBOLS.map((s) => s.description)).size).toBe(72);
    expect(MACHINES.length).toBe(40);
    expect(CONTRACTS.length).toBe(20);
    expect(STARTERS.length).toBe(6);
    expect(SCENARIOS.length).toBe(12);
  });
  it('runs legal strategies across twelve scenarios and measures real outcomes', () => {
    const rows = [];
    for (let scenario = 0; scenario < 12; scenario++) {
      let f = play(44, scenario, scenario % 6);
      const attempts = [{ seed: 44, status: f.status, contract: f.contract }];
      for (let seed = 1; seed <= 4 && f.status !== 'won'; seed++) {
        f = play(seed, scenario, scenario % 6);
        attempts.push({ seed, status: f.status, contract: f.contract });
      }
      rows.push({
        scenario,
        attempts,
        status: f.status,
        contract: f.contract,
        cash: f.cash,
        spins: f.spins,
        bag: f.bag.map((p) => p.id),
        machines: f.machines,
        paid: f.paid,
      });
      expect(validFactory(f)).toBe(true);
    }
    mkdirSync('evidence', { recursive: true });
    writeFileSync(
      'evidence/campaign-audit.json',
      JSON.stringify(rows, null, 2),
    );
    expect(
      rows.filter((r) => r.status === 'won').length,
      JSON.stringify(
        rows.map((r) => ({ s: r.scenario, c: r.contract, status: r.status })),
      ),
    ).toBe(12);
  }, 20000);
  it('a no-draft factory fails from the same fresh starting resources', () => {
    const f = starter(0, 44);
    for (let i = 0; i < 90 && f.status === 'active'; i++) {
      while (f.drafts + f.machineCredits) skipDraft(f);
      spin(f);
    }
    expect(f.status).toBe('lost');
  });
  it('growth,retirement,consumption and delayed payout change actual state', () => {
    const f = starter();
    f.bag = [
      { uid: 0, id: 'seed-0', age: 2, stored: 0 },
      { uid: 1, id: 'crate-0', age: 2, stored: 7 },
      { uid: 2, id: 'coin-5', age: 2, stored: 0 },
      { uid: 3, id: 'worker-0', age: 0, stored: 0 },
      { uid: 4, id: 'fruit-0', age: 0, stored: 0 },
    ];
    f.board = [0, 1, 2, 3, 4];
    const result = payout(f);
    expect(f.bag[0].id).toBe('fruit-0');
    expect(f.bag.find((p) => p.uid === 1)?.stored).toBe(0);
    expect(f.bag.some((p) => p.uid === 2)).toBe(false);
    expect(f.stock.fruit).toBe(0);
    expect(result.amount).toBeGreaterThan(20);
  });
  it('removal costs earned tokens and corrupt saves are rejected', () => {
    const f = starter();
    const uid = f.bag[0].uid;
    expect(removeSymbol(f, uid)).toBe(true);
    expect(f.removals).toBe(2);
    expect(validFactory({ ...f, bag: [{ uid: 0, id: 'unknown' }] })).toBe(
      false,
    );
  });
  it('a won campaign can continue into genuine escalating endless contracts', () => {
    // A verified winning route under the nullbound random stream.
    const f = play(1);
    expect(f.status).toBe('won');
    expect(continueEndless(f)).toBe(true);
    for (let i = 0; i < 12 && f.status === 'active'; i++) {
      choose(f);
      spin(f);
    }
    expect(f.spins).toBeGreaterThan(80);
    expect(f.contract).toBeGreaterThanOrEqual(20);
  });
});

it('keeps rent after production records and accounts for the complete cash change', () => {
  const f = starter(0, 44, 7);
  f.spins = 3;
  f.drafts = 0;
  const before = f.cash;
  const receipt: import('../src/factory').ShiftReceipt = {
    values: {},
    records: [],
  };
  expect(spin(f, undefined, receipt)).toBe(true);
  expect(receipt.records[0].kind).toBe('draw');
  expect(receipt.records.at(-1)).toMatchObject({ kind: 'rent', coins: -43 });
  expect(receipt.draw?.map((p) => p.uid)).toEqual(f.board);
  expect(receipt.records.reduce((n, r) => n + r.coins, 0)).toBe(
    f.cash - before,
  );
});
