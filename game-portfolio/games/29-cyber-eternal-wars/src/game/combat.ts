import { EngineHost, type DeterministicPRNG, type GameDefinition } from '@nullbound/core';
import { ability, isHeavy, isJet, relics, roster, stageInfo } from './roster';
import { validLoadouts } from './gear';
import { validLevels, validSquad } from './progression';
import type {
  Ability,
  Action,
  Battle,
  BattleSnapshot,
  Card,
  Cue,
  HeroId,
  Intent,
  Setup,
  Side,
  Unit,
} from './types';

export function validSetup(input: unknown): input is Setup {
  const s = input as Setup;
  if (!s || !validSquad(s.squad) || !validLevels(s.levels)) return false;
  if (s.loadouts !== undefined && !validLoadouts(s.loadouts)) return false;
  if (s.stage !== undefined && (!Number.isInteger(s.stage) || s.stage < 1 || s.stage > 15))
    return false;
  if (s.enemies !== undefined && !validSquad(s.enemies)) return false;
  if (s.difficulty !== undefined && !['standard', 'veteran', 'prime'].includes(s.difficulty))
    return false;
  return (
    s.mode === 'gauntlet' ||
    (s.mode === 'campaign' && s.stage !== undefined) ||
    (s.mode === 'skirmish' && !!s.enemies && !!s.difficulty)
  );
}

function shuffle<T>(items: T[], prng: DeterministicPRNG) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = prng.nextInt(0, i);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function buildUnit(id: HeroId, index: number, level: number, scale: number, boss = false): Unit {
  const maxHp = Math.round(roster[id].hp * scale * (boss ? 1.4 : 1));
  return {
    id,
    index,
    level,
    side: index < 3 ? 'player' : 'enemy',
    hp: maxHp,
    maxHp,
    boss,
    armor: roster[id].armor + 2 * (level - 1),
    alt: false,
    transformed: false,
    acted: false,
    intent: null,
    shield: 0,
    broken: 0,
    burn: 0,
    stun: 0,
    overcharge: 0,
  };
}

function strength(b: Battle) {
  if (b.mode === 'campaign') return 0.72 + 0.092 * (b.stage - 1);
  if (b.mode === 'gauntlet') return 0.9 + 0.23 * (b.wave - 1);
  return { standard: 1, veteran: 1.45, prime: 2.05 }[b.difficulty];
}

// Enemy order and shuffle length are part of the seeded gauntlet save format.
export const gauntletHeroes: HeroId[] = [
  'aegis',
  'volt',
  'bastion',
  'rex',
  'nightwing',
  'scrapjaw',
];

function deploy(b: Battle, prng: DeterministicPRNG, enemies?: HeroId[]) {
  const stage = stageInfo(b.stage);
  const squad =
    b.mode === 'campaign'
      ? stage.enemies
      : (enemies ?? shuffle([...gauntletHeroes], prng).slice(0, 3));
  const scale = strength(b);
  b.units = b.units
    .slice(0, 3)
    .concat(
      squad.map((id, i) =>
        buildUnit(
          id,
          i + 3,
          Math.min(5, Math.max(1, Math.round(3 * scale - 1))),
          scale,
          i === 0 && b.mode === 'campaign' && !!stage.boss,
        ),
      ),
    );
  b.turn = 1;
  b.queue = [];
  b.hand = [];
  b.deck = [];
  b.discard = b.units
    .slice(0, 3)
    .flatMap(({ index: owner }) => [0, 1, 2, 3].map((slot) => ({ owner, slot })));
  beginTurn(b, prng);
}

function start(setup: Setup, prng: DeterministicPRNG): Battle {
  const units = setup.squad.map((id, i) => {
    const level = setup.levels[id];
    const unit = buildUnit(id, i, level, 1 + (level - 1) * 0.12);
    const loadout = setup.loadouts?.[id];
    if (loadout?.weapon || loadout?.ability) unit.loadout = { ...loadout };
    return unit;
  });
  const b: Battle = {
    mode: setup.mode,
    stage: setup.stage ?? 1,
    difficulty: setup.difficulty ?? 'standard',
    phase: 'player',
    turn: 1,
    energy: 4,
    wave: 1,
    score: 0,
    relics: [],
    units,
    hand: [],
    deck: [],
    discard: [],
    queue: [],
    last: null,
  };
  deploy(b, prng, setup.mode === 'skirmish' ? setup.enemies : undefined);
  return b;
}

function living(b: Battle, side: Side) {
  return b.units.filter((u) => u.side === side && u.hp > 0);
}

function plan(b: Battle, unit: Unit, prng: DeterministicPRNG): Intent {
  const players = living(b, 'player');
  const target = players[prng.nextInt(0, players.length - 1)].index;
  const roll = prng.nextInt(1, 100);
  const power = strength(b) * (unit.boss ? 1.25 : 1) * (unit.alt && !isJet(unit) ? 1.12 : 1);
  if (unit.overcharge)
    return { kind: 'ultimate', name: 'Ultimate', power: Math.round(179 * power * 1.3), target };
  if (roll <= 14) return { kind: 'transform', name: 'Transform', power: 0, target: unit.index };
  if (roll <= 29) return { kind: 'charge', name: 'Charging', power: 0, target: unit.index };
  if (roll <= 48 || isJet(unit))
    return { kind: 'barrage', name: 'Barrage', power: Math.round(59 * power), target };
  return { kind: 'strike', name: 'Heavy Strike', power: Math.round(140 * power), target };
}

function beginTurn(b: Battle, prng: DeterministicPRNG) {
  b.phase = 'player';
  const bonus = b.relics.filter((r) => r === 'reactor').length;
  b.energy = Math.min(10, (b.turn === 1 ? 4 : b.energy + 3) + bonus);
  for (const unit of b.units) {
    unit.transformed = unit.acted = false;
    if (unit.side === 'enemy' && unit.hp > 0) unit.intent = plan(b, unit, prng);
  }
  // Teach stance changes with a signature from each squad member and a cheap attack.
  if (b.mode === 'campaign' && b.stage === 1 && b.turn === 1) {
    const owner = prng.nextInt(0, 2);
    b.hand = b.discard.filter((c) => c.slot === 1);
    b.hand.push(b.discard[owner * 4]);
    b.deck = shuffle(
      b.discard.filter((c) => !b.hand.includes(c)),
      prng,
    );
    b.discard = [];
    return;
  }
  // Deal without replacement from the surviving squad, including across a reshuffle.
  const alive = (card: Card) => b.units[card.owner].hp > 0;
  b.deck = b.deck.filter(alive);
  b.discard = b.discard.filter(alive);
  while (b.hand.length < 4) {
    if (!b.deck.length) {
      b.deck = shuffle(b.discard, prng);
      b.discard = [];
    }
    const next = b.deck.pop();
    if (!next) throw new Error('Incomplete squad deck');
    b.hand.push(next);
  }
}

export function targets(b: Battle, card: Card): number[] {
  const { target } = ability(b, card);
  if (target === 'self') return [card.owner];
  return living(b, target === 'ally' ? 'player' : 'enemy').map((u) => u.index);
}

export function validAction(b: Battle, input: unknown): input is Action {
  const a = input as Action;
  if (!a) return false;
  switch (a.type) {
    case 'END':
      return b.phase === 'player' && a.payload === null;
    case 'STEP':
      return b.phase === 'enemy' && a.payload === null;
    case 'RELIC':
      return (
        b.phase === 'relic' && typeof a.payload === 'string' && Object.hasOwn(relics, a.payload)
      );
    case 'TRANSFORM': {
      const unit = b.units[a.payload];
      return (
        b.phase === 'player' &&
        Number.isInteger(a.payload) &&
        unit?.side === 'player' &&
        unit.hp > 0 &&
        !unit.transformed &&
        !unit.stun
      );
    }
    case 'PLAY': {
      if (b.phase !== 'player' || !Number.isInteger(a.payload?.card)) return false;
      const card = b.hand[a.payload.card];
      return (
        !!card &&
        b.units[card.owner].hp > 0 &&
        ability(b, card).cost <= b.energy &&
        targets(b, card).includes(a.payload.target)
      );
    }
    default:
      return false;
  }
}

function cue(actor: number, kind: Cue['kind'], targets: number[], ultimate = false): Cue {
  return { actor, kind, targets, ultimate, impacts: [] };
}

function status(c: Cue, target: Unit, text: string) {
  c.impacts.push({ target: target.index, amount: 0, text });
}

function shield(c: Cue, target: Unit, amount: number) {
  target.shield += amount;
  status(c, target, '+' + amount + ' SHIELD');
}

function damage(b: Battle, c: Cue, target: Unit, power: number, crit = false) {
  const absorbed = Math.min(target.shield, power);
  target.shield -= absorbed;
  const amount = Math.min(power - absorbed, target.hp);
  target.hp -= amount;
  if (target.side === 'enemy') b.score += amount;
  const text = amount ? (crit ? 'CRIT! ' : '') + '−' + amount : 'BLOCK';
  c.impacts.push({ target: target.index, amount, text });
}

export function armor(unit: Unit) {
  return Math.round(unit.armor * (!unit.alt ? 1.15 : isHeavy(unit) ? 1.3 : 1));
}

function attack(
  b: Battle,
  c: Cue,
  target: Unit,
  power: number,
  prng: DeterministicPRNG,
  effect?: Ability['effect'],
) {
  const actor = b.units[c.actor];
  const precision = !actor.alt && actor.side === 'player';
  if (isJet(target) && prng.nextFloat() < (precision ? 0.15 : 0.25)) {
    status(c, target, 'EVADE');
    return;
  }
  const crit = prng.nextFloat() < 0.05 + (isJet(actor) ? 0.25 : 0) + (effect === 'crit' ? 0.3 : 0);
  const execute = effect === 'execute' && target.hp * 2 < target.maxHp;
  const raw = power * (execute ? 2 : 1) * (crit ? 1.5 : 1) * (target.broken ? 1.35 : 1);
  damage(b, c, target, Math.max(1, Math.round(raw - armor(target) * (precision ? 0.75 : 1))), crit);
  if (!target.hp) return;
  if (effect === 'break') {
    target.broken = 2;
    status(c, target, 'ARMOR BREAK');
  }
  if (effect === 'stun') {
    target.stun = 1;
    target.intent = { kind: 'stun', name: 'Stunned', power: 0, target: target.index };
    status(c, target, 'EMP STUN');
  }
  if (effect === 'burn') {
    target.burn = 3;
    status(c, target, 'PLASMA BURN');
  }
}

function play(b: Battle, index: number, target: number, prng: DeterministicPRNG) {
  const [card] = b.hand.splice(index, 1);
  b.discard.push(card);
  const unit = b.units[card.owner];
  const a = ability(b, card);
  b.energy -= a.cost;
  unit.acted = true;
  const affected = [target, ...targets(b, card).filter((i) => i !== target)].slice(0, a.hits);
  const c = cue(card.owner, a.kind, affected, a.ultimate);
  for (const i of affected) {
    const recipient = b.units[i];
    if (a.target === 'enemy') attack(b, c, recipient, a.power, prng, a.effect);
    if (a.kind === 'shield') shield(c, recipient, a.power);
    if (a.kind === 'heal') {
      const amount = Math.min(recipient.maxHp - recipient.hp, a.power);
      recipient.hp += amount;
      c.impacts.push({ target: i, amount: -amount, text: '+' + amount + ' HP' });
      if (a.effect === 'cleanse') recipient.broken = recipient.stun = recipient.burn = 0;
    }
    if (a.effect === 'overcharge') {
      recipient.overcharge = 2;
      status(c, recipient, 'OVERCHARGE');
    }
    if (a.effect === 'energy') {
      const amount = Math.min(10 - b.energy, a.power);
      b.energy += amount;
      status(c, recipient, '+' + amount + ' ENERGON');
    }
  }
  if (a.effect === 'guard') {
    for (const ally of living(b, 'player')) shield(c, ally, 55);
  }
  return c;
}

function transform(unit: Unit) {
  unit.alt = !unit.alt;
  unit.transformed = true;
  return cue(unit.index, 'transform', [unit.index]);
}

function enemyAction(b: Battle, unit: Unit, prng: DeterministicPRNG): Cue {
  const intent = unit.intent!;
  unit.intent = null;
  if (unit.stun) {
    unit.stun = 0;
    const c = cue(unit.index, 'skip', [unit.index]);
    status(c, unit, 'STUNNED');
    return c;
  }
  if (intent.kind === 'transform') return transform(unit);
  if (intent.kind === 'charge') {
    unit.overcharge = 2;
    const c = cue(unit.index, 'charge', [unit.index]);
    status(c, unit, 'OVERCHARGE');
    return c;
  }
  const players = living(b, 'player');
  const target = players.find((p) => p.index === intent.target) ?? players[0];
  const group = intent.kind === 'barrage' ? players : [target];
  const melee =
    intent.kind !== 'barrage' && ['aegis', 'scrapjaw', 'quarry', 'vesper'].includes(unit.id);
  const c = cue(
    unit.index,
    melee ? 'melee' : 'beam',
    group.map((p) => p.index),
    intent.kind === 'ultimate',
  );
  const effect =
    unit.id === 'rex' || unit.id === 'quarry'
      ? 'break'
      : unit.id === 'scrapjaw'
        ? 'burn'
        : undefined;
  for (const p of group) attack(b, c, p, intent.power, prng, effect);
  return c;
}

function endTurn(b: Battle) {
  b.discard.push(...b.hand);
  b.hand = [];
  b.phase = 'enemy';
  const enemies = living(b, 'enemy');
  b.queue = enemies.map((u) => u.index);
  const boss = enemies.find((u) => u.boss && !u.stun);
  if (!boss) return null;
  if (b.stage === 5) {
    const c = cue(boss.index, 'shield', b.queue.slice());
    for (const enemy of enemies) shield(c, enemy, 30);
    return c;
  }
  if (b.stage === 10 && b.turn % 2 === 0) {
    const players = living(b, 'player');
    const c = cue(
      boss.index,
      'burn',
      players.map((u) => u.index),
    );
    for (const player of players) {
      player.burn = 3;
      status(c, player, 'PLASMA BURN');
    }
    return c;
  }
  if (b.stage === 15 && b.turn % 3 === 0) {
    const c = cue(boss.index, 'charge', b.queue.slice());
    for (const enemy of enemies) {
      enemy.overcharge = 2;
      status(c, enemy, 'OVERCHARGE');
    }
    return c;
  }
  return null;
}

function finishRound(b: Battle) {
  const burned = b.units.filter((u) => u.hp && u.burn);
  for (const u of b.units) {
    u.broken = Math.max(0, u.broken - 1);
    u.overcharge = Math.max(0, u.overcharge - 1);
  }
  if (!burned.length) return null;
  const c = cue(
    burned[0].index,
    'burn',
    burned.map((u) => u.index),
  );
  for (const u of burned) {
    u.burn--;
    damage(b, c, u, 35);
  }
  return c;
}

function advance(b: Battle, action: Action, prng: DeterministicPRNG) {
  b.last = null;
  const roundEnded = action.type === 'STEP' && b.queue.length === 0;
  switch (action.type) {
    case 'PLAY':
      b.last = play(b, action.payload.card, action.payload.target, prng);
      break;
    case 'TRANSFORM':
      b.last = transform(b.units[action.payload]);
      break;
    case 'END':
      b.last = endTurn(b);
      break;
    case 'STEP': {
      const index = b.queue.shift();
      b.last = index === undefined ? finishRound(b) : enemyAction(b, b.units[index], prng);
      break;
    }
    case 'RELIC': {
      b.relics.push(action.payload);
      b.wave++;
      for (const u of b.units.slice(0, 3)) {
        u.broken = u.stun = u.burn = 0;
        if (action.payload === 'repair') u.hp = Math.min(u.maxHp, u.hp + Math.round(0.4 * u.maxHp));
      }
      deploy(b, prng);
      break;
    }
  }
  if (!living(b, 'player').length) b.phase = 'lost';
  else if (!living(b, 'enemy').length) {
    b.phase = b.mode === 'gauntlet' ? 'relic' : 'won';
    b.score += Math.max(0, 1000 - 50 * b.turn);
  } else if (roundEnded) {
    b.turn++;
    beginTurn(b, prng);
  }
}

// As in Tint Tactics, the engine owns every action and random draw. Cloning the
// small entity graph once per action leaves previous snapshots safe for replay.
export function createBattle(input: Setup, seed: number) {
  if (!validSetup(input)) throw new Error('Invalid battle setup');
  const setup = structuredClone(input);
  const definition: GameDefinition<Action, BattleSnapshot> = {
    id: 'cyber-eternal-wars',
    version: '1',
    defaultSeed: seed,
    initialStateFactory: (seed, prng) => ({
      seed,
      tick: 0,
      flags: {},
      topology: null,
      entities: start(setup, prng),
    }),
    registerHandlers(kernel) {
      for (const type of ['PLAY', 'TRANSFORM', 'END', 'STEP', 'RELIC'] as const) {
        kernel.registerHandler(type, (state, action, prng) => {
          if (!validAction(state.entities, action)) throw new Error('Illegal battle action');
          const entities = structuredClone(state.entities);
          advance(entities, action, prng);
          return {
            nextState: { ...state, entities },
            events: entities.last
              ? [{ type: 'CUE', data: entities.last, tick: state.tick + 1 }]
              : [],
          };
        });
      }
    },
  };
  const host = new EngineHost(definition);
  host.boot(seed);
  return host;
}
