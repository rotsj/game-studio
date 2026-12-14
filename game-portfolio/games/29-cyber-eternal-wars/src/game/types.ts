import type { EngineAction, EngineSnapshot } from '@nullbound/core';

export const heroIds = [
  'aegis',
  'volt',
  'bastion',
  'rex',
  'nightwing',
  'scrapjaw',
  'aurora',
  'quarry',
  'vesper',
] as const;
export type HeroId = (typeof heroIds)[number];
export type GearSlot = 'weapon' | 'ability';
export type GearId =
  | 'flare'
  | 'prism'
  | 'comet'
  | 'rift'
  | 'frost'
  | 'nova'
  | 'echo'
  | 'pulse'
  | 'ward'
  | 'rewind'
  | 'uplink'
  | 'veil'
  | 'surge'
  | 'purge'
  | 'aura'
  | 'reflex';
export type Loadout = Partial<Record<GearSlot, GearId>>;
export type Loadouts = Partial<Record<HeroId, Loadout>>;
export type Side = 'player' | 'enemy';
export type Mode = 'campaign' | 'skirmish' | 'gauntlet';
export type Difficulty = 'standard' | 'veteran' | 'prime';
export type RelicId = 'repair' | 'reactor' | 'amplifier';
export type Levels = Record<HeroId, number>;

export interface Progress {
  version: 2;
  gear: GearId[];
  salvage: number;
  seen: number;
  loadouts: Loadouts;
  shards: number;
  cores: number;
  levels: Levels;
  cleared: number;
  bestWave: number;
  bestScore: number;
  squad: HeroId[];
  music: boolean;
  sfx: boolean;
}

export interface Setup {
  loadouts?: Loadouts;
  mode: Mode;
  squad: HeroId[];
  levels: Levels;
  /** Campaign stage, 1–15. */
  stage?: number;
  enemies?: HeroId[];
  difficulty?: Difficulty;
}

export interface Hero {
  name: string;
  short: string;
  role: string;
  vehicle: string;
  color: string;
  hp: number;
  armor: number;
  modelUrl?: string;
}

export interface Intent {
  kind: 'strike' | 'barrage' | 'charge' | 'ultimate' | 'transform' | 'stun';
  name: string;
  power: number;
  target: number;
}

export interface Unit {
  loadout?: Loadout;
  /** Stable indices 0–2 are the player and 3–5 are the enemy. */
  index: number;
  side: Side;
  id: HeroId;
  level: number;
  hp: number;
  maxHp: number;
  armor: number;
  alt: boolean;
  transformed: boolean;
  acted: boolean;
  shield: number;
  broken: number;
  overcharge: number;
  stun: number;
  burn: number;
  intent: Intent | null;
  boss: boolean;
}

export interface Card {
  owner: number;
  slot: number;
}

export interface Ability {
  name: string;
  description: string;
  cost: number;
  kind: 'melee' | 'beam' | 'heal' | 'shield' | 'charge';
  target: 'enemy' | 'ally' | 'self';
  power: number;
  hits: number;
  ultimate: boolean;
  effect?:
    'stun' | 'burn' | 'break' | 'overcharge' | 'execute' | 'crit' | 'guard' | 'cleanse' | 'energy';
}

export interface Impact {
  target: number;
  text: string;
  /** Positive for damage, negative for healing, zero for status. */
  amount: number;
}
export interface Cue {
  actor: number;
  kind: Ability['kind'] | 'transform' | 'skip' | 'burn';
  ultimate: boolean;
  targets: number[];
  impacts: Impact[];
}

export interface Battle {
  mode: Mode;
  stage: number;
  difficulty: Difficulty;
  phase: 'player' | 'enemy' | 'won' | 'lost' | 'relic';
  turn: number;
  energy: number;
  wave: number;
  score: number;
  relics: RelicId[];
  units: Unit[];
  hand: Card[];
  deck: Card[];
  discard: Card[];
  queue: number[];
  last: Cue | null;
}

export type Action =
  | EngineAction<'PLAY', { card: number; target: number }>
  | EngineAction<'TRANSFORM', number>
  | EngineAction<'END', null>
  | EngineAction<'STEP', null>
  | EngineAction<'RELIC', RelicId>;

export type BattleSnapshot = EngineSnapshot<null, Battle>;
