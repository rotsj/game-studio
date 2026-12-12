import { it, expect } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  starter,
  offers,
  machineOffers,
  chooseDraft,
  addMachine,
  skipDraft,
  spin,
} from '../src/factory';
import { play } from './policy';
it('compares trained and first-offer builds from identical starts', () => {
  const rows = [];
  for (let seed = 1; seed <= 20; seed++) {
    const planned = play(seed);
    const naive = starter(0, seed);
    for (let i = 0; i < 80 && naive.status === 'active'; i++) {
      if (naive.drafts) {
        chooseDraft(naive, offers(naive)[0].id);
        if (naive.drafts) skipDraft(naive);
      }
      if (naive.machineCredits) {
        addMachine(naive, machineOffers(naive)[0].id);
        if (naive.machineCredits) skipDraft(naive);
      }
      spin(naive);
    }
    rows.push({
      seed,
      planned: planned.status,
      plannedCash: planned.cash,
      naive: naive.status,
      naiveContract: naive.contract,
    });
  }
  mkdirSync('evidence', { recursive: true });
  writeFileSync('evidence/balance-audit.json', JSON.stringify(rows, null, 2));
  expect(rows.filter((r) => r.planned === 'won').length).toBeGreaterThanOrEqual(
    12,
  );
  expect(rows.filter((r) => r.naive === 'won').length).toBeLessThan(8);
}, 30000);
