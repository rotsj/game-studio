import {
  EngineHost, computeStateChecksum,
  type EngineAction, type EngineEvent, type EngineSnapshot, type GameDefinition,
  type TopologyGraph,
} from '@nullbound/core';
import puzzles from '../puzzles.json';
import {
  DIRECTIONS, endlessGame, newGame, slide, undo, validState,
  type Direction, type State,
} from './rules';
import { boardTopology } from './topology';

export type Progress = {
  version: 1;
  run: State | null;
  stars: number[];
  best: number;
  played: number;
  hints: number;
  undos: number;
  tutorial: boolean;
  difficulty: 0 | 1 | 2;
  daily: Record<string, number>;
  recorded: boolean;
};
export type SavedProgress = Progress & { kernel?: unknown };
export type TintSnapshot = EngineSnapshot<TopologyGraph | null, Progress>;
export type TintAction =
  | EngineAction<'START', { id: number; mode: State['mode']; seed: number }>
  | EngineAction<'SLIDE', { direction: Direction }>
  | EngineAction<'UNDO', null>
  | EngineAction<'HINT_USED', null>
  | EngineAction<'SET_DIFFICULTY', { difficulty: State['difficulty'] }>
  | EngineAction<'HYDRATE', Progress>;

export const defaultProgress = (): Progress => ({
  version: 1, run: null, stars: Array(48).fill(0), best: 0, played: 0,
  hints: 0, undos: 0, tutorial: false, difficulty: 0, daily: {}, recorded: false,
});

export function validProgress(v: unknown): v is Progress {
  const s = v as Progress;
  return (
    !!s && s.version === 1 && (s.run === null || validState(s.run)) &&
    Array.isArray(s.stars) && s.stars.length === 48 &&
    s.stars.every(n => Number.isInteger(n) && n >= 0 && n <= 3) &&
    ['best', 'played', 'hints', 'undos'].every(k =>
      Number.isInteger(s[k as keyof Progress]) && Number(s[k as keyof Progress]) >= 0,
    ) && typeof s.tutorial === 'boolean' && typeof s.recorded === 'boolean' &&
    [0, 1, 2].includes(s.difficulty) && !!s.daily &&
    Object.values(s.daily).every(Number.isFinite)
  );
}

// Select only legacy progress fields: optional checkpoint text never becomes
// part of the next checkpoint (or of a replay action).
function copyProgress(source: Progress): Progress {
  const { version, run, stars, best, played, hints, undos, tutorial, difficulty, daily, recorded } = source;
  return structuredClone({ version, run, stars, best, played, hints, undos, tutorial, difficulty, daily, recorded });
}

function settle(data: Progress) {
  const r = data.run!;
  data.best = Math.max(data.best, r.score);
  if (r.status === 'active' || data.recorded) return;
  data.recorded = true;
  data.played++;
  if (r.status === 'won') {
    const stars = data.hints ? 1 : data.undos || r.moves > r.puzzle.par ? 2 : 3;
    if (r.mode === 'campaign') data.stars[r.puzzle.id] = Math.max(data.stars[r.puzzle.id], stars);
    if (r.mode === 'daily') data.daily[String(r.seed)] = Math.max(data.daily[String(r.seed)] ?? 0, stars);
  }
}

export const tintDefinition: GameDefinition<TintAction, TintSnapshot> = {
  id: 'tint-tactics', version: '1', defaultSeed: 7391,
  initialStateFactory: (seed, prng) => ({
    seed, tick: 0, topology: null, entities: defaultProgress(),
    flags: { randomState: prng.getState() },
  }),
  registerHandlers(kernel) {
    for (const type of ['START', 'SLIDE', 'UNDO', 'HINT_USED', 'SET_DIFFICULTY', 'HYDRATE'] as const) {
      kernel.registerHandler(type, (state, action, prng) => {
        let data = copyProgress(state.entities);
        const events: EngineEvent[] = [];
        const emit = (event: string) => events.push({ type: event, data: null, tick: state.tick + 1 });
        switch (action.type) {
          case 'START': {
            const { id, mode, seed } = action.payload;
            if (!Number.isSafeInteger(seed) || !Number.isInteger(id) || id < 0 || id >= puzzles.length ||
                !['campaign', 'daily', 'endless'].includes(mode)) throw new Error('Invalid table start');
            prng.setState(seed);
            const puzzle = structuredClone(puzzles[mode === 'daily' ? prng.nextInt(0, puzzles.length - 1) : id]);
            if (data.difficulty === 1) puzzle.budget = Math.max(puzzle.par, puzzle.budget - 2);
            if (data.difficulty === 2) puzzle.budget = puzzle.par;
            data.run = mode === 'endless' ? endlessGame(seed, data.difficulty) : newGame(puzzle, mode, seed, data.difficulty);
            data.hints = 0;
            data.undos = 0;
            data.recorded = false;
            emit('STARTED');
            break;
          }
          case 'SLIDE':
            if (data.run && DIRECTIONS.includes(action.payload.direction)) {
              data.tutorial = true;
              if (slide(data.run, action.payload.direction, true, true, prng)) {
                settle(data);
                emit('SLID');
              }
            }
            break;
          case 'UNDO':
            if (data.run && undo(data.run)) {
              // The explicit action retains the game's 60-move undo history
              // across reload, including old saves without host history.
              if (data.run.mode === 'endless') prng.setState(data.run.seed);
              data.undos++;
              data.recorded = false;
              emit('UNDONE');
            }
            break;
          case 'HINT_USED':
            if (data.run) data.hints++;
            break;
          case 'SET_DIFFICULTY':
            if ([0, 1, 2].includes(action.payload.difficulty)) data.difficulty = action.payload.difficulty;
            break;
          case 'HYDRATE':
            if (!validProgress(action.payload)) throw new Error('Invalid saved progress');
            data = copyProgress(action.payload);
            prng.setState(data.run?.seed ?? state.seed);
            emit('RESTORED');
            break;
        }
        return {
          nextState: {
            ...state, entities: data,
            topology: data.run ? boardTopology(data.run.puzzle.w, data.run.puzzle.h) : null,
            flags: { randomState: prng.getState() },
          },
          events,
        };
      });
    }
  },
};

export function createTintHost(seed = tintDefinition.defaultSeed) {
  const host = new EngineHost(tintDefinition);
  host.boot(seed);
  return host;
}

export function restoreTintHost(saved: SavedProgress) {
  const host = createTintHost();
  const progress = validProgress(saved) ? copyProgress(saved) : defaultProgress();
  if (typeof saved?.kernel === 'string') {
    try {
      const state = host.load(saved.kernel);
      const run = progress.run;
      if (validProgress(state.entities) &&
          computeStateChecksum(state) === computeStateChecksum({
            ...state, entities: progress,
            topology: run ? boardTopology(run.puzzle.w, run.puzzle.h) : null,
          })) {
        return host;
      }
    } catch { /* A damaged optional checkpoint must not discard valid progress. */ }
  }
  host.boot();
  host.dispatch({ type: 'HYDRATE', payload: progress });
  return host;
}

export function saveTintProgress(host: ReturnType<typeof createTintHost>): SavedProgress {
  return { ...copyProgress(host.getState().entities), kernel: host.save() };
}
