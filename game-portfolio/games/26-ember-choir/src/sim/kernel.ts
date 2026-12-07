import {
  EngineHost,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import {
  STAGES,
  daily,
  emptyObjectives,
  objectiveKey,
  resolve,
  validChain,
  won,
  type Objectives,
} from '../rules';
import { fresh, valid, type Active, type Save } from '../session';

export type Mode = Active['mode'];

export interface EmberChoirEntities {
  readonly save: Save;
  readonly view: string;
  readonly paused: boolean;
  readonly result: { readonly day: string; readonly turns: number };
  readonly lastMessage: string;
}

export type EmberChoirSnapshot = EngineSnapshot<null, EmberChoirEntities>;

export type EmberChoirAction =
  | EngineAction<'HYDRATE_SAVE', { save: Save; view?: string; paused?: boolean }>
  | EngineAction<'START_RUN', { mode: Mode; stageId?: number; day: string }>
  | EngineAction<'CHOOSE_CELL', { index: number; fromDrag?: boolean }>
  | EngineAction<'UNDO_PATH', Record<string, never>>
  | EngineAction<'COMMIT_CHAIN', Record<string, never>>
  | EngineAction<'CLAIM_VERSE', Record<string, never>>
  | EngineAction<'RETRY_VERSE', { day: string }>
  | EngineAction<'PAUSE', Record<string, never>>
  | EngineAction<'RESUME', Record<string, never>>
  | EngineAction<'SET_VIEW', { view: string }>
  | EngineAction<'TOGGLE_SETTING', { key: 'audio' | 'music' | 'reduced' }>
  | EngineAction<'TOGGLE_RELIC', { relic: string }>;

export function turnLimit(active: Active): number {
  const s = STAGES[active.stage];
  return (
    s.limit +
    (active.loadout.includes('candle') ? 2 : 0) +
    (active.bonusTurns ?? 0) -
    (active.mode === 'endless' ? Math.min(3, Math.floor(active.chain / 12)) : 0)
  );
}

export function verseStatus(active: Active): 'playing' | 'won' | 'lost' {
  const s = STAGES[active.stage];
  if (won(s, active.objectives)) return 'won';
  if (active.turns >= turnLimit(active) || active.objectives.pressure >= 12) return 'lost';
  return 'playing';
}

export function crownsFor(turns: number, maxTurns: number): number {
  const ratio = turns / Math.max(1, maxTurns);
  if (ratio <= 0.65) return 3;
  if (ratio <= 0.85) return 2;
  return 1;
}

export function makeRun(
  save: Save,
  id: number,
  mode: Mode,
  day: string,
  carry?: Active,
): Active {
  const loadout = mode === 'daily' ? ['chorister'] : [...save.equipped];
  const cells = STAGES[id].cells.map((c) => (c ? { ...c } : null));
  if (loadout.includes('ward')) {
    for (const c of cells) {
      if (c?.kind === 'seal' && c.hp) c.hp = Math.max(1, c.hp - 1);
    }
  }
  return {
    stage: id,
    cells,
    objectives: emptyObjectives(),
    turns: 0,
    mode,
    loadout,
    day: carry?.day ?? day,
    index: carry?.index ?? 0,
    total: carry?.total ?? 0,
    chain: carry?.chain ?? 0,
    path: [],
    resonance: 0,
    bonusTurns: 0,
  };
}

function cloneSave(save: Save): Save {
  return structuredClone(save);
}

export const emberChoirDefinition: GameDefinition<EmberChoirAction, EmberChoirSnapshot> = {
  id: 'ember-choir',
  version: '1',
  defaultSeed: 2601,
  initialStateFactory(seed) {
    return {
      seed,
      tick: 0,
      topology: null,
      flags: {},
      entities: {
        save: fresh(),
        view: 'home',
        paused: false,
        result: { day: '', turns: 0 },
        lastMessage: '',
      },
    };
  },
  registerHandlers(kernel) {
    kernel.registerHandler('HYDRATE_SAVE', (state, action) => {
      const nextSave = valid(action.payload.save) ? cloneSave(action.payload.save) : fresh();
      return {
        nextState: {
          ...state,
          entities: {
            ...state.entities,
            save: nextSave,
            view: action.payload.view ?? state.entities.view,
            paused: action.payload.paused ?? state.entities.paused,
          },
        },
        events: [{ type: 'SAVE_HYDRATED', data: {}, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('START_RUN', (state, action) => {
      const nextSave = cloneSave(state.entities.save);
      const { mode, day } = action.payload;
      const stageId = mode === 'daily' ? daily(day)[0] : (action.payload.stageId ?? 0);
      nextSave.active = makeRun(nextSave, stageId, mode, day);
      return {
        nextState: {
          ...state,
          entities: {
            ...state.entities,
            save: nextSave,
            view: 'play',
            paused: false,
            lastMessage: '',
          },
        },
        events: [
          { type: 'RUN_STARTED', data: { mode, stageId }, tick: state.tick + 1 },
        ],
      };
    });

    kernel.registerHandler('CHOOSE_CELL', (state, action) => {
      const { paused, save } = state.entities;
      const active = save.active;
      if (!active || paused || verseStatus(active) !== 'playing') {
        return { nextState: state, events: [] };
      }
      const { index, fromDrag } = action.payload;
      if (!active.cells[index]) {
        return { nextState: state, events: [] };
      }

      const nextSave = cloneSave(save);
      const nextActive = nextSave.active!;
      const p = nextActive.path;
      let lastMessage = '';

      if (p.at(-1) === index) {
        if (!fromDrag) p.pop();
        else return { nextState: state, events: [] };
      } else if (p.includes(index)) {
        nextActive.path = p.slice(0, p.indexOf(index) + 1);
      } else if (!p.length || validChain(nextActive.cells, [...p, index])) {
        p.push(index);
      } else if (!fromDrag) {
        lastMessage = 'ADJACENT SAME-COLOR ONLY';
      } else {
        return { nextState: state, events: [] };
      }

      return {
        nextState: {
          ...state,
          entities: {
            ...state.entities,
            save: nextSave,
            lastMessage,
          },
        },
        events: [
          {
            type: 'CELL_CHOSEN',
            data: { index, pathLength: nextActive.path.length },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('UNDO_PATH', (state) => {
      const { paused, save } = state.entities;
      const active = save.active;
      if (!active || paused || verseStatus(active) !== 'playing' || !active.path.length) {
        return { nextState: state, events: [] };
      }
      const nextSave = cloneSave(save);
      nextSave.active!.path.pop();
      return {
        nextState: {
          ...state,
          entities: {
            ...state.entities,
            save: nextSave,
          },
        },
        events: [{ type: 'PATH_UNDONE', data: {}, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('COMMIT_CHAIN', (state, _action, prng) => {
      const { paused, save } = state.entities;
      const active = save.active;
      if (
        !active ||
        paused ||
        verseStatus(active) !== 'playing' ||
        !validChain(active.cells, active.path)
      ) {
        return { nextState: state, events: [] };
      }

      const nextSave = cloneSave(save);
      const a = nextSave.active!;
      const s = STAGES[a.stage];
      const chainLen = a.path.length;
      const r = resolve(s, a.cells, a.path, a.loadout, prng);
      a.cells = r.cells;
      for (const k of Object.keys(a.objectives) as (keyof Objectives)[]) {
        a.objectives[k] = Math.max(0, a.objectives[k] + r.gain[k]);
      }
      a.turns++;
      a.path = [];

      let res = a.resonance ?? 0;
      const key = objectiveKey(s);
      if (chainLen >= 4) res += 2;
      else if (chainLen === 3) res += 1;
      else if (r.gain[key] === 0) res = 0;

      const events: EngineEvent[] = [
        {
          type: 'CHAIN_COMMITTED',
          data: { chainLen, scoreGain: r.gain.score, turns: a.turns },
          tick: state.tick + 1,
        },
      ];

      let lastMessage = '';
      if (res >= 3) {
        a.resonance = res - 3;
        a.bonusTurns = (a.bonusTurns ?? 0) + 1;
        if (s.family === 'ember') a.objectives.pressure = Math.max(0, a.objectives.pressure - 1);
        lastMessage = 'SURGE! +1 BONUS TURN';
        events.push({ type: 'SURGE_TRIGGERED', data: {}, tick: state.tick + 1 });
      } else {
        a.resonance = res;
      }

      const nextStatus = verseStatus(a);
      if (nextStatus === 'won') {
        events.push({ type: 'VERSE_WON', data: { stage: a.stage, turns: a.turns }, tick: state.tick + 1 });
      } else if (nextStatus === 'lost') {
        events.push({ type: 'VERSE_LOST', data: { stage: a.stage, turns: a.turns }, tick: state.tick + 1 });
      }

      return {
        nextState: {
          ...state,
          entities: {
            ...state.entities,
            save: nextSave,
            lastMessage,
          },
        },
        events,
      };
    });

    kernel.registerHandler('CLAIM_VERSE', (state) => {
      const { paused, save } = state.entities;
      const a = save.active;
      if (!a || paused || verseStatus(a) !== 'won') {
        return { nextState: state, events: [] };
      }

      const nextSave = cloneSave(save);
      const nextActive = nextSave.active!;
      const maxTurns = turnLimit(nextActive);
      const c = crownsFor(nextActive.turns, maxTurns);
      const bonus = Math.max(0, maxTurns - nextActive.turns) * 120 + nextActive.objectives.score * 25;
      nextSave.totalScore = (nextSave.totalScore ?? 0) + bonus;

      let nextView = state.entities.view;
      let nextResult = state.entities.result;

      if (nextActive.mode === 'career') {
        nextSave.wins++;
        nextSave.bestTurns[nextActive.stage] = nextSave.bestTurns[nextActive.stage]
          ? Math.min(nextSave.bestTurns[nextActive.stage], nextActive.turns)
          : nextActive.turns;
        nextSave.crowns ??= Array(72).fill(0);
        nextSave.crowns[nextActive.stage] = Math.max(nextSave.crowns[nextActive.stage] ?? 0, c);
        if (!nextSave.stars.includes(nextActive.stage)) nextSave.stars.push(nextActive.stage);
        nextSave.unlocked = Math.max(nextSave.unlocked, Math.min(71, nextActive.stage + 1));
        for (const [i, r] of ['spark', 'candle', 'ward'].entries()) {
          if (nextSave.stars.length >= (i + 1) * 12 && !nextSave.relics.includes(r)) {
            nextSave.relics.push(r);
          }
        }
        if (nextActive.stage === 71) {
          nextSave.active = undefined;
          nextView = 'career-result';
        } else {
          nextSave.active = makeRun(nextSave, nextActive.stage + 1, 'career', nextActive.day);
        }
      } else if (nextActive.mode === 'daily') {
        nextActive.total += nextActive.turns;
        nextActive.index++;
        if (nextActive.index === 4) {
          nextResult = { day: nextActive.day, turns: nextActive.total };
          nextSave.dailyBest[nextActive.day] = Math.min(
            nextSave.dailyBest[nextActive.day] ?? Infinity,
            nextActive.total,
          );
          nextSave.active = undefined;
          nextView = 'daily-result';
        } else {
          nextSave.active = makeRun(
            nextSave,
            daily(nextActive.day)[nextActive.index],
            'daily',
            nextActive.day,
            nextActive,
          );
        }
      } else {
        nextActive.chain++;
        nextSave.bestChain = Math.max(nextSave.bestChain, nextActive.chain);
        nextSave.active = makeRun(
          nextSave,
          (nextActive.stage + 17) % 72,
          'endless',
          nextActive.day,
          nextActive,
        );
      }

      return {
        nextState: {
          ...state,
          entities: {
            ...state.entities,
            save: nextSave,
            view: nextView,
            result: nextResult,
            lastMessage: '',
          },
        },
        events: [{ type: 'VERSE_CLAIMED', data: { bonus }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('RETRY_VERSE', (state, action) => {
      const old = state.entities.save.active;
      if (!old) return { nextState: state, events: [] };
      const nextSave = cloneSave(state.entities.save);
      nextSave.active =
        old.mode === 'endless'
          ? makeRun(nextSave, 0, 'endless', action.payload.day)
          : makeRun(nextSave, old.stage, old.mode, action.payload.day, old);
      return {
        nextState: {
          ...state,
          entities: {
            ...state.entities,
            save: nextSave,
            paused: false,
            lastMessage: '',
          },
        },
        events: [{ type: 'VERSE_RETRIED', data: { stage: nextSave.active.stage }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('PAUSE', (state) => ({
      nextState: { ...state, entities: { ...state.entities, paused: true } },
      events: [],
    }));

    kernel.registerHandler('RESUME', (state) => ({
      nextState: { ...state, entities: { ...state.entities, paused: false } },
      events: [],
    }));

    kernel.registerHandler('SET_VIEW', (state, action) => ({
      nextState: {
        ...state,
        entities: {
          ...state.entities,
          view: action.payload.view,
          paused: action.payload.view === 'play' ? false : state.entities.paused,
        },
      },
      events: [],
    }));

    kernel.registerHandler('TOGGLE_SETTING', (state, action) => {
      const nextSave = cloneSave(state.entities.save);
      const k = action.payload.key;
      nextSave[k] = !nextSave[k];
      return {
        nextState: { ...state, entities: { ...state.entities, save: nextSave } },
        events: [],
      };
    });

    kernel.registerHandler('TOGGLE_RELIC', (state, action) => {
      const nextSave = cloneSave(state.entities.save);
      const r = action.payload.relic;
      if (!nextSave.relics.includes(r)) return { nextState: state, events: [] };
      if (nextSave.equipped.includes(r)) {
        nextSave.equipped = nextSave.equipped.filter((v) => v !== r);
      } else if (nextSave.equipped.length < 3) {
        nextSave.equipped.push(r);
      }
      return {
        nextState: { ...state, entities: { ...state.entities, save: nextSave } },
        events: [],
      };
    });
  },
};

export function createEmberChoirHost(seed?: number) {
  const host = new EngineHost(emberChoirDefinition);
  host.boot(seed);
  return host;
}
