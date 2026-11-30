import {
  createRun,
  freshCareer,
  place,
  improve,
  recycle,
  cast,
  release,
  step,
  medals,
  type Run,
} from './rules';
import { TOOL } from './content';
export type ReplayAction =
  | { kind: 'place'; id: string; floor: number; x: number }
  | { kind: 'cast'; id: string; floor: number }
  | { kind: 'improve' | 'recycle'; uid: number }
  | { kind: 'release' };
export type DailyReplay = {
  version: 1;
  seed: number;
  ticks: number;
  events: (ReplayAction & { tick: number })[];
};
export const dailyScore = (g: Run) =>
  g.stats.kills * 100 + medals(g) * 1000 + Math.floor(g.fear) - Math.floor(g.time);
export function validReplay(v: unknown): v is DailyReplay {
  if (!v || typeof v !== 'object') return false;
  const r = v as DailyReplay,
    int = (x: unknown, max: number) => Number.isInteger(x) && Number(x) >= 0 && Number(x) <= max;
  return (
    r.version === 1 &&
    int(r.seed, 99991231) &&
    r.seed >= 20260101 &&
    int(r.ticks, 18000) &&
    Array.isArray(r.events) &&
    r.events.length <= 3000 &&
    r.events.every(
      (e) =>
        e &&
        int(e.tick, r.ticks) &&
        (['release'].includes(e.kind) ||
          (e.kind === 'place' &&
            typeof e.id === 'string' &&
            Object.hasOwn(TOOL, e.id) &&
            int(e.floor, 6) &&
            int(e.x, 5)) ||
          (e.kind === 'cast' &&
            typeof e.id === 'string' &&
            Object.hasOwn(TOOL, e.id) &&
            int(e.floor, 6)) ||
          ((e.kind === 'improve' || e.kind === 'recycle') && int(e.uid, 10000))),
    )
  );
}
export function verifyReplay(input: unknown) {
  if (!validReplay(input)) return null;
  const g = createRun(freshCareer(), 0, 'daily', input.seed);
  let tick = 0;
  for (const e of input.events) {
    if (e.tick < tick) return null;
    while (tick < e.tick) {
      if (g.phase !== 'wave') return null;
      step(g, 0.1);
      tick++;
    }
    const ok =
      e.kind === 'place'
        ? place(g, e.id, e.floor, e.x)
        : e.kind === 'cast'
          ? cast(g, e.id, e.floor)
          : e.kind === 'improve'
            ? improve(g, e.uid)
            : e.kind === 'recycle'
              ? recycle(g, e.uid)
              : release(g);
    if (!ok) return null;
  }
  while (tick < input.ticks) {
    if (g.phase !== 'wave') return null;
    step(g, 0.1);
    tick++;
  }
  return g.phase === 'won'
    ? {
        score: dailyScore(g),
        seconds: Math.floor(g.time),
        kills: g.stats.kills,
        crown: g.crown,
        seed: g.seed,
      }
    : null;
}
