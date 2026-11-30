import { solve, type State } from './rules';
self.onmessage = (e: MessageEvent<State>) => self.postMessage(solve(e.data, 160000)?.[0] ?? null);
