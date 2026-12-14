import type { Ability, Battle, Card, Hero, HeroId, RelicId, Unit } from './types';

export const roster: Record<HeroId, Hero> = {
  aegis: {
    name: 'Aegis Prime',
    short: 'Aegis',
    role: 'Heavy Commander',
    vehicle: 'Semi-Truck',
    hp: 620,
    armor: 40,
    color: '#43dfff',
  },
  volt: {
    name: 'Voltstrider',
    short: 'Volt',
    role: 'Recon Striker',
    vehicle: 'Interceptor',
    hp: 450,
    armor: 16,
    color: '#ffc642',
  },
  bastion: {
    name: 'Bastion Medic',
    short: 'Bastion',
    role: 'Support Artillery',
    vehicle: 'Ambulance APC',
    hp: 510,
    armor: 25,
    color: '#55ffbd',
  },
  rex: {
    name: 'Dreadnought Rex',
    short: 'Rex',
    role: 'Siege Juggernaut',
    vehicle: 'Rail-Tank',
    hp: 650,
    armor: 35,
    color: '#ad75ff',
  },
  nightwing: {
    name: 'Nightwing',
    short: 'Nightwing',
    role: 'Aerial Assassin',
    vehicle: 'Stealth Jet',
    hp: 420,
    armor: 15,
    color: '#ff365c',
  },
  scrapjaw: {
    name: 'Scrapjaw',
    short: 'Scrapjaw',
    role: 'Brawler Bruiser',
    vehicle: 'Cyber-Buggy',
    hp: 560,
    armor: 25,
    color: '#ff7836',
  },
};
export const heroIds = Object.keys(roster) as HeroId[];

export const sectors = ['Helion Spire', 'Rust Sea', 'Obsidian Citadel'];
const stages: [string, HeroId, HeroId, HeroId, string?][] = [
  ['First Contact', 'rex', 'nightwing', 'scrapjaw'],
  ['Cable Lift', 'scrapjaw', 'volt', 'bastion'],
  ['Cloud Rails', 'aegis', 'nightwing', 'volt'],
  ['Signal Flare', 'rex', 'volt', 'bastion'],
  [
    'Iron Halo',
    'rex',
    'nightwing',
    'bastion',
    'Rex shields every enemy for 30 before each enemy phase.',
  ],
  ['Dead Channel', 'scrapjaw', 'aegis', 'volt'],
  ['Salt Circuit', 'nightwing', 'scrapjaw', 'rex'],
  ['Acid Rain', 'bastion', 'nightwing', 'volt'],
  ['Drift Mines', 'rex', 'aegis', 'scrapjaw'],
  ['Black Tide', 'scrapjaw', 'volt', 'bastion', 'Scrapjaw ignites the entire squad on even turns.'],
  ['Void Gate', 'aegis', 'rex', 'bastion'],
  ['Neon Fault', 'volt', 'scrapjaw', 'nightwing'],
  ['Twin Cores', 'rex', 'aegis', 'nightwing'],
  ['Last Relay', 'bastion', 'rex', 'scrapjaw'],
  [
    'Total Eclipse',
    'nightwing',
    'rex',
    'scrapjaw',
    'Nightwing overcharges all enemies every third turn.',
  ],
];
export function stageInfo(stage: number) {
  const [name, front, middle, rear, boss] = stages[stage - 1];
  return {
    name,
    sector: sectors[Math.floor((stage - 1) / 5)],
    enemies: [front, middle, rear],
    boss: boss ?? null,
  };
}

export const relics: Record<RelicId, { name: string; description: string }> = {
  repair: { name: 'Rebuild', description: 'Restore 40% HP to all units, including fallen allies.' },
  reactor: { name: 'Flux Cell', description: '+1 Energon each turn for the rest of the run.' },
  amplifier: { name: 'Amplifier', description: '+20% damage for the rest of the run.' },
};

export function isJet(unit: Unit) {
  return unit.alt && (unit.id === 'volt' || unit.id === 'nightwing');
}

function skill(
  name: string,
  cost: number,
  kind: Ability['kind'],
  power: number,
  effect?: Ability['effect'],
  hits = 1,
): Ability {
  const target =
    kind === 'charge' ? 'self' : kind === 'shield' || kind === 'heal' ? 'ally' : 'enemy';
  return { name, cost, kind, power, hits, effect, target, ultimate: cost >= 4, description: '' };
}

// The signature changes in place, so an already-drawn card can be repurposed.
const signatures: Record<HeroId, [Ability, Ability]> = {
  aegis: [
    skill('Ion Blade Cleave', 2, 'melee', 235, 'guard'),
    skill('Armored Ram', 2, 'melee', 165, 'stun', 2),
  ],
  volt: [
    skill('Arc Dash', 2, 'melee', 155, undefined, 2),
    skill('Supersonic Strafe', 2, 'beam', 105, undefined, 3),
  ],
  bastion: [
    skill('Nanite Pulse', 1, 'heal', 200, 'cleanse'),
    skill('Orbital Beacon', 1, 'charge', 3, 'energy'),
  ],
  rex: [
    skill('Fusion Cannon', 2, 'beam', 265, 'break'),
    skill('Siege Bombardment', 2, 'beam', 125, undefined, 3),
  ],
  nightwing: [
    skill('Null-Ray Snipe', 2, 'beam', 195, 'stun'),
    skill('Afterburner Barrage', 2, 'beam', 95, 'crit', 3),
  ],
  scrapjaw: [
    skill('Shredder Claws', 2, 'melee', 220, 'burn'),
    skill('Nitro Takedown', 2, 'melee', 250, 'execute'),
  ],
};
const basic: Record<HeroId, Ability> = {
  aegis: skill('Ion Slash', 1, 'melee', 155),
  volt: skill('Spark Bolt', 1, 'beam', 150),
  bastion: skill('Pulse Shot', 1, 'beam', 140),
  rex: skill('Rail Shot', 1, 'beam', 160),
  nightwing: skill('Ghost Ray', 1, 'beam', 145),
  scrapjaw: skill('Rend', 1, 'melee', 155),
};
const tactical: Record<HeroId, Ability> = {
  aegis: skill('Fortress', 1, 'shield', 180),
  volt: skill('Dynamo', 1, 'shield', 110, 'overcharge'),
  bastion: skill('Surge', 1, 'heal', 135, 'overcharge'),
  rex: skill('Piercer', 1, 'beam', 135, 'break'),
  nightwing: skill('Dark Nova', 1, 'beam', 125, 'burn'),
  scrapjaw: skill('Shock Fist', 1, 'melee', 105, 'stun'),
};
const ultimate: Record<HeroId, Ability> = {
  aegis: skill('Solar Edge', 4, 'melee', 295, 'guard', 3),
  volt: skill('Thunderhead', 4, 'beam', 255, 'stun', 3),
  bastion: skill('Sanctuary', 4, 'heal', 320, 'cleanse', 3),
  rex: skill('Starbreaker', 4, 'beam', 325, 'break', 3),
  nightwing: skill('Event Horizon', 4, 'beam', 310, 'crit', 3),
  scrapjaw: skill('Meltdown', 4, 'melee', 315, 'burn', 3),
};

const effects = {
  guard: 'Team Shield +55',
  stun: 'EMP Stun',
  burn: 'Plasma Burn',
  break: 'Armor Break',
  overcharge: 'Overcharge',
  cleanse: 'Cleanse',
  execute: 'Double vs. below half HP',
  crit: 'High crit',
  energy: '',
};

export function ability(battle: Battle, card: Card): Ability {
  const unit = battle.units[card.owner];
  const { id, level, alt, acted } = unit;
  const slots = [
    basic[id],
    signatures[id][alt ? 1 : 0],
    level >= 2 ? tactical[id] : skill('Guard', 1, 'shield', 125),
    level >= 4 ? ultimate[id] : skill('Core Burst', 4, 'beam', 235, undefined, 3),
  ];
  const result = { ...slots[card.slot] };
  if (alt && !acted && (id === 'volt' || id === 'scrapjaw')) result.cost--;
  const { kind, target, hits, effect } = result;
  const buffs = battle.relics.filter((r) => r === 'amplifier').length;
  if (kind !== 'charge') {
    const multiplier =
      target === 'enemy'
        ? (1 + buffs * 0.2) * (unit.overcharge ? 1.3 : 1)
        : kind === 'shield' && !alt
          ? 1.25
          : 1;
    result.power = Math.round(result.power * (1 + 0.12 * (level - 1)) * multiplier);
  }
  const stat = { beam: 'DMG', melee: 'DMG', heal: 'HP', shield: 'Shield', charge: 'Energon' }[kind];
  const amount = (target === 'enemy' ? '' : '+') + result.power + ' ' + stat;
  result.description = [
    amount,
    hits > 1 && (hits === 3 ? 'All' : '2 targets'),
    effect && effects[effect],
  ]
    .filter(Boolean)
    .join(' · ');
  return result;
}
