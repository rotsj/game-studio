import { preview, stages, type State } from '../sim/rules';
import { ticket, type Receipt } from './catalog';

// A v5 checkpoint from the original release has a settled batch but no pre-fire heat.
// Reconstruct only a receipt that agrees with all the recorded consequences.
export function restoredReceipt(
  state: State,
  savedHeat?: number,
): Receipt | null {
  const last = state.last;
  if (!last) return null;
  const stage = stages[state.stage];
  const ids = [...last.fired, ...last.cracked];
  const pots = stage.pots.filter((p) => ids.includes(p.id));
  const heats = Number.isInteger(savedHeat)
    ? [savedHeat!]
    : Array.from({ length: 10 }, (_, i) => i);
  const candidates: Receipt[] = [];
  for (const heat of heats) {
    if (Math.max(0, heat - stage.cooling) !== state.heat) continue;
    for (let chain = 0; chain <= 4; chain++) {
      const expected = preview({ ...state, heat, chain, selected: ids });
      if (
        expected.points === last.points &&
        expected.chain === last.chain &&
        expected.perfect === last.perfect &&
        expected.cracked.join() === last.cracked.join() &&
        expected.label === last.label
      )
        candidates.push(ticket(pots, heat, expected));
    }
  }
  return candidates.length &&
    candidates.every((c) => JSON.stringify(c) === JSON.stringify(candidates[0]))
    ? candidates[0]
    : null;
}
