import { type Game, initial, saveValid, contracts, type Tool } from './rules';
import { readStored, writeStored } from './platform';
const KEY = 'velvet-vault-save-v2',
  KERNEL_KEY = 'velvet-vault-kernel-v1',
  CAREER = 'velvet-vault-career-v2';
export type Career = {
  v: 2;
  cases: number;
  contracts: number;
  cache: number;
  wins: number;
  bestCache: number;
  dailyBest: number;
  unlocked: Tool[];
  equipped: Tool[];
  secured: string[];
  history: { seed: number; score: number; won: boolean; mode: Game['mode'] }[];
  last?: { seed: number; stage: number; mode: Game['mode'] };
};
const all: Tool[] = ['velvetGlove', 'wireCutter', 'falseBadge', 'luckyCharm'];
const fresh = (): Career => ({
  v: 2,
  cases: 0,
  contracts: 0,
  cache: 0,
  wins: 0,
  bestCache: 0,
  dailyBest: 0,
  unlocked: ['velvetGlove'],
  equipped: ['velvetGlove'],
  secured: [],
  history: [],
});
const valid = (x: unknown): x is Career => {
  if (!x || typeof x !== 'object') return false;
  const c = x as Partial<Career>;
  return (
    c.v === 2 &&
    ['cases', 'contracts', 'cache', 'wins', 'bestCache', 'dailyBest'].every(
      (k) => Number.isInteger(c[k as keyof Career]) && (c[k as keyof Career] as number) >= 0,
    ) &&
    Array.isArray(c.unlocked) &&
    c.unlocked.every((x) => all.includes(x)) &&
    Array.isArray(c.equipped) &&
    c.equipped.length <= 2 &&
    c.equipped.every((x) => c.unlocked?.includes(x)) &&
    Array.isArray(c.secured) &&
    c.secured.every((x) => contracts.some((n) => n.id === x)) &&
    new Set(c.secured).size === c.secured.length &&
    Array.isArray(c.history) &&
    c.history.length <= 20 &&
    c.history.every(
      (h) =>
        h &&
        Number.isSafeInteger(h.seed) &&
        Number.isSafeInteger(h.score) &&
        h.score >= 0 &&
        typeof h.won === 'boolean' &&
        ['run', 'daily', 'endless'].includes(h.mode),
    ) &&
    (!c.last ||
      (Number.isSafeInteger(c.last.seed) &&
        Number.isInteger(c.last.stage) &&
        c.last.stage >= 0 &&
        ['run', 'daily', 'endless'].includes(c.last.mode)))
  );
};
export const career = () => readStored<Career>(CAREER, fresh, valid);
const unlock = (secured: string[]) => all.filter((_, i) => secured.length >= [0, 12, 24, 36][i]);
export const setEquipped = (tool: Tool) => {
  const c = career();
  if (!c.unlocked.includes(tool)) return c;
  const equipped = c.equipped.includes(tool)
    ? c.equipped.filter((x) => x !== tool)
    : [...c.equipped, tool].slice(-2);
  const n = { ...c, equipped };
  writeStored(CAREER, n);
  return n;
};
export const recordContract = (before: Game, after: Game = before) => {
  const c = career();
  if (
    after.stage !== before.stage + 1 ||
    (c.last?.seed === after.seed && c.last.stage >= after.stage && c.last.mode === after.mode)
  )
    return c;
  const newIds = after.secured.filter((id) => !c.secured.includes(id));
  const secured = [...c.secured, ...newIds];
  const n: Career = {
    ...c,
    cases: c.cases + (before.stage === 0 ? 1 : 0),
    contracts: c.contracts + 1,
    cache: c.cache + Math.max(0, after.score - before.score),
    bestCache: Math.max(c.bestCache, after.score),
    dailyBest: after.mode === 'daily' ? Math.max(c.dailyBest, after.score) : c.dailyBest,
    secured,
    unlocked: unlock(secured),
    equipped: c.equipped.filter((x) => unlock(secured).includes(x)),
    last: { seed: after.seed, stage: after.stage, mode: after.mode },
  };
  writeStored(CAREER, n);
  return n;
};
export const recordFinish = (g: Game) => {
  const c = career();
  if (g.status === 'playing' || c.history.some((h) => h.seed === g.seed && h.mode === g.mode))
    return c;
  const n = {
    ...c,
    wins: c.wins + (g.status === 'won' ? 1 : 0),
    history: [
      { seed: g.seed, score: g.score, won: g.status === 'won', mode: g.mode },
      ...c.history,
    ].slice(0, 20),
  };
  writeStored(CAREER, n);
  return n;
};
export const load = () => readStored<Game>(KEY, () => initial(), saveValid);
export const save = (g: Game) => writeStored(KEY, g);
export const loadCheckpoint = (): string | null => {
  try {
    return localStorage.getItem(KERNEL_KEY);
  } catch {
    return null;
  }
};
export const saveCheckpoint = (serialized: string) => {
  try {
    localStorage.setItem(KERNEL_KEY, serialized);
  } catch {
    /* Optional checkpoint storage; primary save remains in KEY. */
  }
};
export const clear = () => {
  localStorage.removeItem(KEY);
  localStorage.removeItem(KERNEL_KEY);
  localStorage.removeItem(CAREER);
};
