import { solve, type State } from './rules';
self.onmessage = (event: MessageEvent<State>) => {
  const route = solve(event.data, 100000);
  self.postMessage(route?.[0] ?? null);
};
