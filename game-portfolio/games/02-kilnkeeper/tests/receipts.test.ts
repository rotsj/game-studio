import { describe, expect, it } from 'vitest';
import { act, fresh, select, stages, preview } from '../src/sim/rules';
import { restoredReceipt } from '../src/bench/receipts';
import { bodyFor, ticket } from '../src/bench/catalog';

describe('studio print registration', () => {
  it('uses 24 bodies in six mould families across the authored shelves', () => {
    const bodies = stages.flatMap((stage, n) =>
      stage.pots.map((pot) => bodyFor(n, pot)),
    );
    expect(new Set(bodies.map((body) => body.form)).size).toBe(6);
    expect(new Set(bodies.map((body) => body.form + '/' + body.row)).size).toBe(
      24,
    );
  });
  it('reconciles legal single, pair and mixed triple receipts for every shelf at every heat', () => {
    for (const [stageIndex, stage] of stages.entries()) {
      for (let heat = 0; heat <= 9; heat++) {
        for (const ids of [[0], [1, 2], [0, 2, 5]]) {
          const state = ids.reduce(select, { ...fresh(stageIndex), heat });
          const forecast = preview(state);
          const receipt = ticket(
            stage.pots.filter((p) => ids.includes(p.id)),
            heat,
            forecast,
          );
          expect(
            receipt.entries.reduce((n, e) => n + e.points, 0) +
              receipt.chain +
              receipt.synergy,
          ).toBe(forecast.points);
          expect(restoredReceipt(act(state, 'fire'), heat)).toEqual(receipt);
        }
      }
    }
  });
});
