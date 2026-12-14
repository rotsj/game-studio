import type { Ability, Battle, Card, Hero, HeroId, GearId, GearSlot, RelicId, Unit } from './types';
import { gear, skill, scaleCard } from './gear';
export { heroIds } from './types';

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
  aurora: {
    name: 'Aurora',
    short: 'Aurora',
    role: 'Aerial Healer',
    vehicle: 'Rescue Glider',
    hp: 445,
    armor: 19,
    color: '#ff88bb',
  },
  quarry: {
    name: 'Quarry',
    short: 'Quarry',
    role: 'Siege Miner',
    vehicle: 'Mining Crawler',
    hp: 680,
    armor: 37,
    color: '#c4f750',
  },
  vesper: {
    name: 'Vesper',
    short: 'Vesper',
    role: 'Recon Racer',
    vehicle: 'Roadster',
    hp: 475,
    armor: 21,
    color: '#59f5e1',
  },
};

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
  return unit.alt && (unit.id === 'volt' || unit.id === 'nightwing' || unit.id === 'aurora');
}

function isRecon(unit: Unit) {
  return unit.alt && (unit.id === 'volt' || unit.id === 'scrapjaw' || unit.id === 'vesper');
}

export function isHeavy(unit: Unit) {
  return unit.alt && ['aegis', 'bastion', 'rex', 'quarry'].includes(unit.id);
}

export function stanceDescription(unit: Unit): string {
  if (!unit.alt)
    return unit.side === 'player'
      ? 'Armor +15% · Guard +25% · Ignore 25% of enemy armor'
      : 'Armor +15%';
  return [
    isHeavy(unit) && 'Armor +30%',
    isJet(unit) && 'Evasion and crit +25%',
    isRecon(unit) && unit.side === 'player' && 'First card costs 1 less',
    unit.side === 'enemy' && !isJet(unit) && 'Damage +12%',
  ]
    .filter(Boolean)
    .join(' · ');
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
  aurora: [
    skill('Rose Circuit', 2, 'heal', 175, 'cleanse', 2),
    skill('Sunrise Wake', 3, 'heal', 115, 'overcharge', 3),
  ],
  quarry: [
    skill('Fault Line', 2, 'melee', 160, 'break', 2),
    skill('Bedrock Roll', 3, 'melee', 140, 'guard', 3),
  ],
  vesper: [
    skill('Twilight Feint', 2, 'melee', 225, 'crit'),
    skill('Slipstream', 2, 'beam', 120, 'execute', 2),
  ],
};
const basic: Record<HeroId, Ability> = {
  aegis: skill('Ion Slash', 1, 'melee', 155),
  volt: skill('Spark Bolt', 1, 'beam', 150),
  bastion: skill('Pulse Shot', 1, 'beam', 140),
  rex: skill('Rail Shot', 1, 'beam', 160),
  nightwing: skill('Ghost Ray', 1, 'beam', 145),
  scrapjaw: skill('Rend', 1, 'melee', 155),
  aurora: skill('Sunbeam', 1, 'beam', 145),
  quarry: skill('Stone Fist', 1, 'melee', 155),
  vesper: skill('Lightstep', 1, 'melee', 150),
};
const tactical: Record<HeroId, Ability> = {
  aegis: skill('Fortress', 1, 'shield', 180),
  volt: skill('Dynamo', 1, 'shield', 110, 'overcharge'),
  bastion: skill('Surge', 1, 'heal', 135, 'overcharge'),
  rex: skill('Piercer', 1, 'beam', 135, 'break'),
  nightwing: skill('Dark Nova', 1, 'beam', 125, 'burn'),
  scrapjaw: skill('Shock Fist', 1, 'melee', 105, 'stun'),
  aurora: skill('Daybreak', 1, 'shield', 85, undefined, 2),
  quarry: skill('Granite Wall', 2, 'shield', 110, undefined, 3),
  vesper: skill('Trailblaze', 1, 'beam', 110, 'burn'),
};
const ultimate: Record<HeroId, Ability> = {
  aegis: skill('Solar Edge', 4, 'melee', 295, 'guard', 3),
  volt: skill('Thunderhead', 4, 'beam', 255, 'stun', 3),
  bastion: skill('Sanctuary', 4, 'heal', 320, 'cleanse', 3),
  rex: skill('Starbreaker', 4, 'beam', 325, 'break', 3),
  nightwing: skill('Event Horizon', 4, 'beam', 310, 'crit', 3),
  scrapjaw: skill('Meltdown', 4, 'melee', 315, 'burn', 3),
  aurora: skill('Golden Hour', 4, 'shield', 195, 'overcharge', 3),
  quarry: skill('Mantle Split', 4, 'melee', 320, 'break', 3),
  vesper: skill('Night Rally', 4, 'beam', 260, 'execute', 3),
};

const guard = skill('Guard', 1, 'shield', 125);
const burst = skill('Core Burst', 4, 'beam', 235, undefined, 3);

function equipment(id: HeroId, level: number, slot: GearSlot, item?: GearId): Ability {
  if (item && gear[item].slot === slot) return gear[item];
  if (slot === 'weapon') return basic[id];
  return level >= 2 ? tactical[id] : guard;
}

export function equippedCard(id: HeroId, level: number, slot: GearSlot, item?: GearId): Ability {
  return scaleCard(equipment(id, level, slot, item), level, false);
}

export function ability(battle: Battle, card: Card): Ability {
  const unit = battle.units[card.owner];
  const { id, level, alt, loadout } = unit;
  const slots = [
    equipment(id, level, 'weapon', loadout?.weapon),
    signatures[id][alt ? 1 : 0],
    equipment(id, level, 'ability', loadout?.ability),
    level >= 4 ? ultimate[id] : burst,
  ];
  const buffs = battle.relics.filter((r) => r === 'amplifier').length;
  const result = scaleCard(
    slots[card.slot],
    level,
    alt,
    (1 + buffs * 0.2) * (unit.overcharge ? 1.3 : 1),
  );
  if (isRecon(unit) && !unit.acted) result.cost--;
  return result;
}
