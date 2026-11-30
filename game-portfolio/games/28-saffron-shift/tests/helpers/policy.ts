import { act, legalActions, type Action, type State } from '../../src/rules';

const rank = (s: State, a: Action) => {
  if (a.type === 'serve') {
    const job = s.jobs[a.station]!,
      order = s.orders[job.order];
    return 10_000 + (order.vip ? 1_000 : 0) - order.deadline;
  }
  if (a.type === 'start') {
    const order = s.orders[a.order];
    return 5_000 + (order.vip ? 900 : 0) + (order.allergy ? 100 : 0) - order.deadline;
  }
  return a.type === 'clean' ? 1_000 : 0;
};
export function chooseAction(s: State): Action {
  return [...legalActions(s)].sort((a, b) => rank(s, b) - rank(s, a))[0] ?? { type: 'wait' };
}
export function play(s: State, naive = false, cap = 160) {
  let state = s,
    actions = 0;
  while (state.status === 'playing' && actions++ < cap) {
    const legal = legalActions(state);
    // A weak FIFO cook prioritizes cleanup before starting new jobs.
    const action = naive
      ? (legal.find((a) => a.type === 'serve') ??
        legal.find((a) => a.type === 'clean') ??
        legal.find((a) => a.type === 'start') ??
        legal.find((a) => a.type === 'wait')!)
      : chooseAction(state);
    state = act(state, action);
  }
  return state;
}
