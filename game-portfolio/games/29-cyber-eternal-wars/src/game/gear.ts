import { heroIds, type Ability, type GearId, type GearSlot, type Loadouts } from './types';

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

export function skill(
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

// The armory, Hangar and active hand use the same scaling and effect text.
export function scaleCard(
  base: Ability,
  level: number,
  alt: boolean,
  damageMultiplier = 1,
): Ability {
  const { kind, target, hits, effect } = base;
  const multiplier = target === 'enemy' ? damageMultiplier : kind === 'shield' && !alt ? 1.25 : 1;
  const power =
    kind === 'charge' ? base.power : Math.round(base.power * (1 + 0.12 * (level - 1)) * multiplier);
  const stat = { beam: 'DMG', melee: 'DMG', heal: 'HP', shield: 'Shield', charge: 'Energon' }[kind];
  const amount = (target === 'enemy' ? '' : '+') + power + ' ' + stat;
  const description = [
    amount,
    hits > 1 && (hits === 3 ? 'All' : '2 targets'),
    effect && effects[effect],
  ]
    .filter(Boolean)
    .join(' · ');
  return { ...base, power, description };
}

function item(slot: GearSlot, ...args: Parameters<typeof skill>) {
  const base = skill(...args);
  // Retain base power for stance changes, preview the item on a level-one bot.
  return { ...base, slot, description: scaleCard(base, 1, false).description };
}

export const gear: Record<GearId, Ability & { slot: GearSlot }> = {
  flare: item('weapon', 'Flare Coil', 1, 'beam', 105, 'burn'),
  prism: item('weapon', 'Prism Arc', 1, 'beam', 94, undefined, 2),
  comet: item('weapon', 'Comet Edge', 2, 'melee', 235, 'execute'),
  rift: item('weapon', 'Rift Fang', 1, 'melee', 125, 'break'),
  frost: item('weapon', 'Frost Shard', 2, 'beam', 185, 'stun'),
  nova: item('weapon', 'Nova Ring', 2, 'beam', 115, undefined, 3),
  echo: item('weapon', 'Echo Claw', 1, 'melee', 135, 'crit'),
  pulse: item('weapon', 'Pulse Halo', 2, 'beam', 175, 'guard'),
  ward: item('ability', 'Star Ward', 1, 'shield', 165),
  rewind: item('ability', 'Rewind', 2, 'heal', 280),
  uplink: item('ability', 'Uplink', 1, 'charge', 2, 'energy'),
  veil: item('ability', 'Mist Veil', 2, 'shield', 92, undefined, 3),
  surge: item('ability', 'Flux Surge', 1, 'shield', 90, 'overcharge'),
  purge: item('ability', 'Purge', 1, 'heal', 140, 'cleanse'),
  aura: item('ability', 'Dawn Aura', 2, 'heal', 100, 'overcharge', 2),
  reflex: item('ability', 'Reflex', 2, 'beam', 95, 'stun', 2),
};
export const gearIds = Object.keys(gear) as GearId[];

function record(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype
  );
}

export function validLoadouts(value: unknown): value is Loadouts {
  return (
    record(value) &&
    Object.entries(value).every(
      ([id, slots]) =>
        heroIds.some((hero) => hero === id) &&
        record(slots) &&
        Object.entries(slots).every(
          ([slot, item]) =>
            typeof item === 'string' &&
            Object.hasOwn(gear, item) &&
            gear[item as GearId].slot === slot,
        ),
    )
  );
}
