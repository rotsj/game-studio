import {
  EngineHost,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import {
  HOLES,
  TECH_COST,
  maxStrokes,
  shot,
  tick,
  type Ball,
  type Technique,
} from '../rules';
import {
  bankScore,
  buy,
  dailyHoles,
  equip,
  freshSession,
  validSession,
  type ActiveRun,
  type Mode,
  type SessionSave,
} from '../session';

export interface SwitchbackCompletedRun {
  readonly mode: Mode;
  readonly hole: number;
  readonly strokes: number;
  readonly total: number;
}

export interface SwitchbackEntities {
  readonly save: SessionSave;
  readonly active: ActiveRun | null;
  readonly busted: boolean;
  readonly lastCompleted: SwitchbackCompletedRun | null;
}

export type SwitchbackSnapshot = EngineSnapshot<null, SwitchbackEntities>;

export type SwitchbackAction =
  | EngineAction<'HYDRATE_SAVE', { readonly save: SessionSave }>
  | EngineAction<
      'START_RUN',
      { readonly mode: Mode; readonly hole?: number; readonly day: string; readonly startedAt: number }
    >
  | EngineAction<'SHOOT', { readonly angle: number; readonly power: number }>
  | EngineAction<'STEP', { readonly steps?: number }>
  | EngineAction<'RETRY_HOLE', Record<string, never>>
  | EngineAction<'SELECT_TECH', { readonly tech: Technique }>
  | EngineAction<'BANK_HOLE', Record<string, never>>
  | EngineAction<'TOGGLE_ALT', Record<string, never>>
  | EngineAction<'SELECT_SLOT', { readonly slot: number }>
  | EngineAction<'BUY_TECH', { readonly tech: Technique }>
  | EngineAction<'EQUIP_TECH', { readonly slot: number; readonly tech: Technique }>
  | EngineAction<'TOGGLE_SETTING', { readonly key: 'audio' | 'music' | 'reduced' }>;

function cloneActive(active: ActiveRun | null | undefined): ActiveRun | null {
  if (!active) return null;
  return {
    ...active,
    bag: [...active.bag],
    ball: active.ball ? { ...active.ball } : undefined,
  };
}

function cloneSave(save: SessionSave, activeOverride?: ActiveRun | null): SessionSave {
  const nextActive = activeOverride === undefined ? cloneActive(save.active) : cloneActive(activeOverride);
  return {
    ...save,
    unlocked: [...save.unlocked],
    holes: [...save.holes],
    bag: [...save.bag],
    medals: [...save.medals],
    medalGrades: [...save.medalGrades],
    altMedalGrades: [...save.altMedalGrades],
    scores: [...save.scores],
    altScores: [...save.altScores],
    dailyBest: { ...save.dailyBest },
    stats: { ...save.stats },
    active: nextActive ?? undefined,
  };
}

function isBustedRun(active: ActiveRun | null): boolean {
  if (!active?.ball) return false;
  const h = HOLES[active.hole];
  if (!h) return false;
  return !active.ball.holed && (active.ball.wet || active.ball.resting) && active.ball.strokes >= maxStrokes(h);
}

function withEntities(
  state: SwitchbackSnapshot,
  entities: SwitchbackEntities,
): SwitchbackSnapshot {
  return {
    ...state,
    entities,
  };
}

export const switchbackDefinition: GameDefinition<SwitchbackAction, SwitchbackSnapshot> = {
  id: 'switchback-links',
  version: '2',
  defaultSeed: 2401,
  initialStateFactory: (seed) => ({
    seed,
    tick: 0,
    topology: null,
    flags: {},
    entities: {
      save: freshSession(),
      active: null,
      busted: false,
      lastCompleted: null,
    },
  }),
  registerHandlers(kernel) {
    kernel.registerHandler('HYDRATE_SAVE', (state, action) => {
      const incoming = validSession(action.payload.save) ? action.payload.save : freshSession();
      const active = cloneActive(incoming.active);
      const save = cloneSave(incoming, active);
      return {
        nextState: withEntities(state, {
          save,
          active,
          busted: isBustedRun(active),
          lastCompleted: null,
        }),
        events: [{ type: 'SAVE_HYDRATED', data: { hasActive: active !== null }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('START_RUN', (state, action) => {
      const { mode, day, startedAt } = action.payload;
      const requestedHole = action.payload.hole ?? 0;
      const prevSave = state.entities.save;
      const hole =
        mode === 'daily'
          ? dailyHoles(day)[0]
          : prevSave.holes.includes(requestedHole)
            ? requestedHole
            : prevSave.holes[0] ?? 0;
      const runAlt = mode === 'career' && prevSave.alt;
      const runBag = mode === 'daily' ? ['draw', 'punch', 'bank'] : [...prevSave.bag];
      const active: ActiveRun = {
        mode,
        hole,
        daily: day,
        dailyIndex: 0,
        bag: runBag,
        strokes: 0,
        startedAt,
        ball: undefined,
        clock: 0,
        tech: runBag[0],
        alt: runAlt,
        dailyTotal: 0,
      };
      const save = cloneSave(prevSave, active);
      return {
        nextState: withEntities(state, {
          save,
          active,
          busted: false,
          lastCompleted: null,
        }),
        events: [{ type: 'RUN_STARTED', data: { mode, hole }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('SHOOT', (state, action) => {
      const prevActive = state.entities.active;
      if (!prevActive || state.entities.busted) {
        return { nextState: state, events: [] };
      }
      const h = HOLES[prevActive.hole];
      if (!h) return { nextState: state, events: [] };
      const prevBall = prevActive.ball ? ({ ...prevActive.ball } as Ball) : undefined;
      if (prevBall && !prevBall.resting) {
        return { nextState: state, events: [] };
      }
      const nextBall = shot(
        h,
        action.payload.angle,
        action.payload.power,
        prevActive.tech as Technique,
        prevBall,
        prevActive.alt,
      );
      const nextActive: ActiveRun = {
        ...cloneActive(prevActive)!,
        ball: { ...nextBall },
        strokes: nextBall.strokes,
      };
      const save = cloneSave(state.entities.save, nextActive);
      save.stats.shots += 1;
      return {
        nextState: withEntities(state, {
          save,
          active: nextActive,
          busted: false,
          lastCompleted: null,
        }),
        events: [
          {
            type: 'SHOT_FIRED',
            data: { hole: prevActive.hole, strokes: nextBall.strokes, tech: prevActive.tech },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('STEP', (state, action) => {
      const prevActive = state.entities.active;
      if (!prevActive?.ball || state.entities.busted) {
        return { nextState: state, events: [] };
      }
      const h = HOLES[prevActive.hole];
      if (!h) return { nextState: state, events: [] };
      const ball: Ball = { ...prevActive.ball };
      if (ball.holed || ball.wet || ball.resting) {
        return { nextState: state, events: [] };
      }

      const steps = Math.max(1, Math.floor(action.payload.steps ?? 1));
      let clock = prevActive.clock;
      let lastTag = ball.last;
      const events: EngineEvent[] = [];
      const nextTick = state.tick + 1;

      for (let i = 0; i < steps && !ball.holed && !ball.wet && !ball.resting; i++) {
        tick(ball, h, prevActive.tech as Technique, clock / 60);
        if (ball.last !== lastTag) {
          if (ball.last === 'bank' || ball.last === 'gate') {
            events.push({ type: 'BALL_BOUNCED', data: { kind: ball.last }, tick: nextTick });
          }
          lastTag = ball.last;
        }
        clock += 1;
      }

      const limit = maxStrokes(h);
      let busted = false;
      const nextActive: ActiveRun = {
        ...cloneActive(prevActive)!,
        ball: { ...ball },
        clock,
      };
      const save = cloneSave(state.entities.save, nextActive);

      if (ball.holed) {
        events.push({ type: 'BALL_HOLED', data: { hole: prevActive.hole, strokes: ball.strokes }, tick: nextTick });
      } else if (ball.wet || ball.resting) {
        if (ball.strokes >= limit) {
          busted = true;
          if (save.streak) save.streak = 0;
          events.push({ type: 'HOLE_BUSTED', data: { hole: prevActive.hole, strokes: ball.strokes }, tick: nextTick });
        } else if (ball.wet) {
          events.push({ type: 'BALL_WET', data: { hole: prevActive.hole }, tick: nextTick });
        } else {
          events.push({ type: 'BALL_RESTED', data: { hole: prevActive.hole }, tick: nextTick });
        }
      }

      return {
        nextState: withEntities(state, {
          save,
          active: nextActive,
          busted,
          lastCompleted: null,
        }),
        events,
      };
    });

    kernel.registerHandler('RETRY_HOLE', (state) => {
      const prevActive = state.entities.active;
      if (!prevActive) return { nextState: state, events: [] };
      const nextActive: ActiveRun = {
        ...cloneActive(prevActive)!,
        ball: undefined,
        strokes: 0,
        clock: 0,
      };
      const save = cloneSave(state.entities.save, nextActive);
      return {
        nextState: withEntities(state, {
          save,
          active: nextActive,
          busted: false,
          lastCompleted: null,
        }),
        events: [{ type: 'HOLE_RETRIED', data: { hole: prevActive.hole }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('SELECT_TECH', (state, action) => {
      const prevActive = state.entities.active;
      if (!prevActive) return { nextState: state, events: [] };
      if (prevActive.ball && !prevActive.ball.resting) return { nextState: state, events: [] };
      if (!prevActive.bag.includes(action.payload.tech)) return { nextState: state, events: [] };
      const nextActive: ActiveRun = {
        ...cloneActive(prevActive)!,
        tech: action.payload.tech,
      };
      const save = cloneSave(state.entities.save, nextActive);
      return {
        nextState: withEntities(state, {
          save,
          active: nextActive,
          busted: state.entities.busted,
          lastCompleted: null,
        }),
        events: [{ type: 'TECH_SELECTED', data: { tech: action.payload.tech }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('BANK_HOLE', (state) => {
      const prevActive = state.entities.active;
      if (!prevActive?.ball?.holed) return { nextState: state, events: [] };
      const strokes = prevActive.ball.strokes;
      const h = HOLES[prevActive.hole];
      if (!h) return { nextState: state, events: [] };

      const save = cloneSave(state.entities.save);
      if (prevActive.mode === 'daily') {
        const dailyTotal = prevActive.dailyTotal + strokes;
        const dailyIndex = prevActive.dailyIndex + 1;
        if (dailyIndex === 6) {
          save.dailyBest[prevActive.daily] = Math.min(
            save.dailyBest[prevActive.daily] ?? Infinity,
            dailyTotal,
          );
          save.active = undefined;
          return {
            nextState: withEntities(state, {
              save,
              active: null,
              busted: false,
              lastCompleted: {
                mode: 'daily',
                hole: prevActive.hole,
                strokes,
                total: dailyTotal,
              },
            }),
            events: [{ type: 'DAILY_COMPLETED', data: { total: dailyTotal }, tick: state.tick + 1 }],
          };
        }
        const nextHole = dailyHoles(prevActive.daily)[dailyIndex];
        const nextActive: ActiveRun = {
          ...cloneActive(prevActive)!,
          hole: nextHole,
          dailyIndex,
          dailyTotal,
          ball: undefined,
          strokes: 0,
          clock: 0,
        };
        save.active = cloneActive(nextActive) ?? undefined;
        return {
          nextState: withEntities(state, {
            save,
            active: nextActive,
            busted: false,
            lastCompleted: null,
          }),
          events: [{ type: 'HOLE_BANKED', data: { hole: prevActive.hole, nextHole }, tick: state.tick + 1 }],
        };
      }

      bankScore(save, prevActive.hole, strokes, h.par, prevActive.alt);
      if (prevActive.hole === 47) {
        save.active = undefined;
        return {
          nextState: withEntities(state, {
            save,
            active: null,
            busted: false,
            lastCompleted: {
              mode: 'career',
              hole: prevActive.hole,
              strokes,
              total: strokes,
            },
          }),
          events: [{ type: 'CAREER_COMPLETED', data: { hole: 47 }, tick: state.tick + 1 }],
        };
      }

      const nextHole = prevActive.hole + 1;
      const nextActive: ActiveRun = {
        ...cloneActive(prevActive)!,
        hole: nextHole,
        ball: undefined,
        strokes: 0,
        clock: 0,
      };
      save.active = cloneActive(nextActive) ?? undefined;
      return {
        nextState: withEntities(state, {
          save,
          active: nextActive,
          busted: false,
          lastCompleted: null,
        }),
        events: [{ type: 'HOLE_BANKED', data: { hole: prevActive.hole, nextHole }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('TOGGLE_ALT', (state) => {
      const save = cloneSave(state.entities.save);
      save.alt = !save.alt;
      return {
        nextState: withEntities(state, {
          ...state.entities,
          save,
        }),
        events: [{ type: 'ALT_TOGGLED', data: { alt: save.alt }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('SELECT_SLOT', (state, action) => {
      const { slot } = action.payload;
      if (!Number.isInteger(slot) || slot < 0 || slot > 2) {
        return { nextState: state, events: [] };
      }
      const save = cloneSave(state.entities.save);
      save.equipped = slot;
      return {
        nextState: withEntities(state, {
          ...state.entities,
          save,
        }),
        events: [{ type: 'SLOT_SELECTED', data: { slot }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('BUY_TECH', (state, action) => {
      const save = cloneSave(state.entities.save);
      const bought = buy(save, action.payload.tech, TECH_COST[action.payload.tech]);
      if (!bought) return { nextState: state, events: [] };
      return {
        nextState: withEntities(state, {
          ...state.entities,
          save,
        }),
        events: [{ type: 'TECH_BOUGHT', data: { tech: action.payload.tech }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('EQUIP_TECH', (state, action) => {
      const save = cloneSave(state.entities.save);
      const equipped = equip(save, action.payload.slot, action.payload.tech);
      if (!equipped) return { nextState: state, events: [] };
      return {
        nextState: withEntities(state, {
          ...state.entities,
          save,
        }),
        events: [
          {
            type: 'TECH_EQUIPPED',
            data: { slot: action.payload.slot, tech: action.payload.tech },
            tick: state.tick + 1,
          },
        ],
      };
    });

    kernel.registerHandler('TOGGLE_SETTING', (state, action) => {
      const save = cloneSave(state.entities.save);
      const key = action.payload.key;
      save[key] = !save[key];
      return {
        nextState: withEntities(state, {
          ...state.entities,
          save,
        }),
        events: [{ type: 'SETTING_TOGGLED', data: { key, value: save[key] }, tick: state.tick + 1 }],
      };
    });
  },
};

export function createSwitchbackHost(seed?: number) {
  const host = new EngineHost(switchbackDefinition);
  host.boot(seed);
  return host;
}
