import {
  DeterministicPRNG,
  EngineHost,
  type EngineAction,
  type EngineEvent,
  type EngineSnapshot,
  type GameDefinition,
} from '@nullbound/core';
import {
  attempt,
  buy,
  initial,
  reroll,
  saveValid,
  toggle,
  type Game,
  type Mode,
  type Tool,
} from '../rules';

export type VelvetAction =
  | EngineAction<'START_RUN', { seed: number; mode: Mode; tools: Tool[]; day?: number }>
  | EngineAction<'HYDRATE_RUN', { game: Game }>
  | EngineAction<'TOGGLE_DIE', { index: number }>
  | EngineAction<'REROLL', Record<string, never>>
  | EngineAction<'ATTEMPT', { index: number }>
  | EngineAction<'BUY_TOOL', { tool: Tool }>;

export type VelvetSnapshot = EngineSnapshot<null, Game>;

function flagsFromGame(g: Game): Record<string, boolean | number | string> {
  return {
    mode: g.mode,
    status: g.status,
    stage: g.stage,
    heat: g.heat,
    score: g.score,
  };
}

function makeSnapshot(
  prev: VelvetSnapshot,
  nextGame: Game,
  seedOverride?: number,
): VelvetSnapshot {
  return {
    seed: seedOverride ?? prev.seed,
    tick: prev.tick,
    topology: null,
    flags: flagsFromGame(nextGame),
    entities: nextGame,
  };
}

export const velvetDefinition: GameDefinition<VelvetAction, VelvetSnapshot> = {
  id: 'velvet-vault',
  version: '1',
  defaultSeed: 1,
  initialStateFactory: (seed) => {
    const game = initial(seed, 'run', [], 1);
    return {
      seed,
      tick: 0,
      topology: null,
      flags: flagsFromGame(game),
      entities: game,
    };
  },
  registerHandlers(kernel) {
    kernel.registerHandler('START_RUN', (state, action, prng) => {
      const { seed, mode, tools, day = 1 } = action.payload;
      prng.setState(new DeterministicPRNG(seed).getState());
      const nextGame = initial(seed, mode, tools, day);
      return {
        nextState: makeSnapshot(state, nextGame, seed),
        events: [{ type: 'RUN_STARTED', data: { seed, mode }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('HYDRATE_RUN', (state, action) => {
      const { game } = action.payload;
      if (!saveValid(game)) {
        return { nextState: state, events: [] };
      }
      const nextGame = structuredClone(game);
      return {
        nextState: makeSnapshot(state, nextGame, nextGame.seed),
        events: [{ type: 'RUN_HYDRATED', data: { seed: nextGame.seed }, tick: state.tick + 1 }],
      };
    });

    kernel.registerHandler('TOGGLE_DIE', (state, action) => {
      const prevGame = state.entities;
      const nextGame = toggle(prevGame, action.payload.index);
      const events: EngineEvent[] =
        nextGame === prevGame
          ? []
          : [
              {
                type: 'DIE_TOGGLED',
                data: { index: action.payload.index, locked: nextGame.locked[action.payload.index] },
                tick: state.tick + 1,
              },
            ];
      return {
        nextState: makeSnapshot(state, nextGame),
        events,
      };
    });

    kernel.registerHandler('REROLL', (state, _action, prng) => {
      const prevGame = state.entities;
      const nextGame = reroll(prevGame, prng);
      const events: EngineEvent[] =
        nextGame === prevGame
          ? []
          : [
              {
                type: 'DICE_REROLLED',
                data: { dice: nextGame.dice, heat: nextGame.heat, rerolls: nextGame.rerolls },
                tick: state.tick + 1,
              },
            ];
      if (nextGame.status !== 'playing' && prevGame.status === 'playing') {
        events.push({
          type: 'RUN_ENDED',
          data: { status: nextGame.status, score: nextGame.score, stage: nextGame.stage },
          tick: state.tick + 1,
        });
      }
      return {
        nextState: makeSnapshot(state, nextGame),
        events,
      };
    });

    kernel.registerHandler('ATTEMPT', (state, action, prng) => {
      const prevGame = state.entities;
      const nextGame = attempt(prevGame, action.payload.index, prng);
      const events: EngineEvent[] = [];
      if (nextGame !== prevGame) {
        if (nextGame.stage > prevGame.stage) {
          events.push({
            type: 'CONTRACT_SECURED',
            data: {
              index: action.payload.index,
              stage: nextGame.stage,
              score: nextGame.score,
              gain: nextGame.lastGain,
              bonus: nextGame.lastBonus,
            },
            tick: state.tick + 1,
          });
        } else {
          events.push({
            type: 'CONTRACT_MISSED',
            data: {
              index: action.payload.index,
              heat: nextGame.heat,
              misses: nextGame.misses,
            },
            tick: state.tick + 1,
          });
        }
        if (nextGame.status !== 'playing' && prevGame.status === 'playing') {
          events.push({
            type: 'RUN_ENDED',
            data: { status: nextGame.status, score: nextGame.score, stage: nextGame.stage },
            tick: state.tick + 1,
          });
        }
      }
      return {
        nextState: makeSnapshot(state, nextGame),
        events,
      };
    });

    kernel.registerHandler('BUY_TOOL', (state, action) => {
      const prevGame = state.entities;
      const nextGame = buy(prevGame, action.payload.tool);
      const events: EngineEvent[] =
        nextGame === prevGame
          ? []
          : [
              {
                type: 'TOOL_BOUGHT',
                data: { tool: action.payload.tool, score: nextGame.score },
                tick: state.tick + 1,
              },
            ];
      return {
        nextState: makeSnapshot(state, nextGame),
        events,
      };
    });
  },
};

export function createVelvetHost(seed = velvetDefinition.defaultSeed): EngineHost<VelvetAction, VelvetSnapshot> {
  const host = new EngineHost(velvetDefinition);
  host.boot(seed);
  return host;
}
