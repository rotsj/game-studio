export type School = 'ember' | 'jade' | 'iron' | 'echo';
export type Effect = Partial<
  Record<
    | 'hit'
    | 'guard'
    | 'heal'
    | 'draw'
    | 'burn'
    | 'poison'
    | 'weak'
    | 'expose'
    | 'energy'
    | 'thorns'
    | 'cleanse'
    | 'rupture'
    | 'bash'
    | 'chain'
    | 'dispel'
    | 'mend',
    number
  >
>;
export type Card = {
  id: string;
  name: string;
  school: School;
  cost: number;
  effect: Effect;
  law: string;
  rank: number;
};
export const SCHOOLS: {
  id: School;
  name: string;
  title: string;
  detail: string;
  color: string;
  hp: number;
}[] = [
  {
    id: 'ember',
    name: 'Cinder',
    title: 'The consuming oath',
    detail: 'Your first attack each beat deals 3 more damage. Burn ignores armor.',
    color: '#ec5034',
    hp: 54,
  },
  {
    id: 'jade',
    name: 'Thicket',
    title: 'The patient oath',
    detail: 'Apply 1 extra poison. Every third beat restores 3 health.',
    color: '#2db294',
    hp: 58,
  },
  {
    id: 'iron',
    name: 'Bastion',
    title: 'The unbroken oath',
    detail: 'Keep up to 5 guard between beats. Guard-strikes turn defense into force.',
    color: '#e7b34a',
    hp: 64,
  },
  {
    id: 'echo',
    name: 'Refrain',
    title: 'The returning oath',
    detail: 'Start each beat with 4 energy instead of 3; a smaller health reserve.',
    color: '#7cbde2',
    hp: 46,
  },
];
// Eighteen different clauses per school: each combines a different tactical purpose.
const patterns: { title: string; cost: number; effect: Effect; rank: number }[] = [
  { title: 'Stroke', cost: 1, effect: { hit: 7 }, rank: 0 },
  { title: 'Shelter', cost: 1, effect: { guard: 7 }, rank: 0 },
  { title: 'Spark', cost: 1, effect: { hit: 4, burn: 3 }, rank: 0 },
  { title: 'Briar', cost: 1, effect: { poison: 4, guard: 3 }, rank: 0 },
  { title: 'Rebuttal', cost: 1, effect: { guard: 6, thorns: 3 }, rank: 0 },
  { title: 'Witness', cost: 0, effect: { draw: 2 }, rank: 0 },
  { title: 'Mercy', cost: 1, effect: { heal: 5, cleanse: 3 }, rank: 0 },
  { title: 'Fracture', cost: 1, effect: { hit: 5, expose: 2 }, rank: 1 },
  { title: 'Hush', cost: 1, effect: { weak: 2, guard: 5 }, rank: 1 },
  { title: 'Reversal', cost: 2, effect: { bash: 1, guard: 5, hit: 4 }, rank: 1 },
  { title: 'Lantern', cost: 0, effect: { energy: 1, guard: 2 }, rank: 1 },
  { title: 'Undertow', cost: 2, effect: { rupture: 2, hit: 8 }, rank: 1 },
  { title: 'Concord', cost: 1, effect: { chain: 6, hit: 6 }, rank: 1 },
  { title: 'Unbinding', cost: 1, effect: { dispel: 1, hit: 8 }, rank: 2 },
  { title: 'Bloodletter', cost: 2, effect: { hit: 16, burn: 2 }, rank: 2 },
  { title: 'Sanctuary', cost: 2, effect: { guard: 13, heal: 3 }, rank: 2 },
  { title: 'Renewal', cost: 1, effect: { mend: 2, draw: 1, guard: 4 }, rank: 2 },
  { title: 'Testament', cost: 3, effect: { hit: 13, poison: 4, guard: 8 }, rank: 2 },
];
const prefixes: Record<School, string[]> = {
  ember: [
    'Ash',
    'Flame',
    'Cinder',
    'Firethorn',
    'Scorch',
    'Ember',
    'Warmth',
    'Furnace',
    'Smoke',
    'Brand',
    'Sun',
    'Wildfire',
    'Blaze',
    'Molten',
    'Pyre',
    'Hearth',
    'Phoenix',
    'Last Flame',
  ],
  jade: [
    'Vine',
    'Canopy',
    'Nettle',
    'Nightshade',
    'Bark',
    'Seed',
    'Dew',
    'Thorn',
    'Moss',
    'Root',
    'Firefly',
    'Venom',
    'Grove',
    'Shears',
    'Briar',
    'Orchard',
    'Spring',
    'Wildwood',
  ],
  iron: [
    'Steel',
    'Bulwark',
    'Forge',
    'Barb',
    'Shield',
    'Bell',
    'Salve',
    'Hammer',
    'Edict',
    'Anvil',
    'Coal',
    'Siege',
    'Chain',
    'Chisel',
    'Halberd',
    'Citadel',
    'Reforge',
    'Last Wall',
  ],
  echo: [
    'Ink',
    'Margin',
    'Rune',
    'Whisper',
    'Mirror',
    'Index',
    'Lullaby',
    'Rift',
    'Silence',
    'Reflection',
    'Starlight',
    'Resonance',
    'Chorus',
    'Eraser',
    'Crescendo',
    'Library',
    'Revision',
    'Last Word',
  ],
};
export const CARDS: Card[] = SCHOOLS.flatMap(({ id }) =>
  patterns.map((p, n) => {
    const effect = { ...p.effect };
    if (id === 'ember' && [0, 7, 12, 14].includes(n)) effect.burn = (effect.burn ?? 0) + 2;
    if (id === 'jade' && [2, 7, 11, 14].includes(n)) effect.poison = (effect.poison ?? 0) + 2;
    if (id === 'iron' && [0, 6, 8, 12].includes(n)) effect.guard = (effect.guard ?? 0) + 3;
    if (id === 'echo' && [1, 3, 8, 13].includes(n)) effect.draw = (effect.draw ?? 0) + 1;
    return {
      id: `${id}-${n}`,
      name: `${prefixes[id][n]} ${p.title}`,
      school: id,
      cost: p.cost,
      effect,
      law: {
        ember: 'Deal 3 piercing damage each beat.',
        jade: 'Apply 2 poison each beat.',
        iron: 'Gain 5 guard each beat.',
        echo: 'Draw 1 extra clause each beat.',
      }[id],
      rank: p.rank,
    };
  }),
);
export const CARD = Object.fromEntries(CARDS.map((c) => [c.id, c])) as Record<string, Card>;
export const HOUSES = [
  {
    name: 'The Gilded Court',
    rival: 'Aurel, Stag Magistrate',
    edict: 'tribute',
    text: 'Each seal costs 1 health. The Court turns unspent energy into guard.',
    story: 'The deer demand a signature in gold. You answer with an empty page.',
    ending: 'The gilded census burns. For the first time, a name can be left unwritten.',
  },
  {
    name: 'The Red Masque',
    rival: 'Ves, Fox Duelist',
    edict: 'riposte',
    text: 'Every third clause played each beat provokes a 2-damage riposte.',
    story: 'Behind a lacquer mask, every smile is a sharpened contract.',
    ending: 'Ves leaves the mask on your desk. The person beneath it finally owes no one.',
  },
  {
    name: 'The High Archive',
    rival: 'Orra, Owl Archivist',
    edict: 'silence',
    text: 'On Counter beats your first draw clause costs 1 extra energy.',
    story: 'The Archive remembers promises that no living person made.',
    ending: 'You open the windows. A thousand years of sealed letters take wing.',
  },
  {
    name: 'The Verdant Glass',
    rival: 'Seth, Serpent Alchemist',
    edict: 'venom',
    text: 'Opening beats apply 2 poison. Cleanse or race the accumulating venom.',
    story: 'A cure and a poison differ only in the sentence around them.',
    ending: 'The serpent labels every bottle honestly. It is a more radical cure than yours.',
  },
  {
    name: 'The Brass Bastion',
    rival: 'Toma, Tortoise Sentinel',
    edict: 'armor',
    text: 'The sentinel gains 5 guard each beat. Burn and poison bypass it.',
    story: 'The Bastion was built to protect a vow. It has forgotten whose.',
    ending: 'Toma lowers the drawbridge. A shield is useful only when someone can stand behind it.',
  },
  {
    name: 'The White Lantern',
    rival: 'Iri, Moth Oracle',
    edict: 'echo',
    text: 'Verdict beats echo the number of laws you have sealed as extra damage.',
    story: 'The Oracle sees every future except the one in which you refuse.',
    ending: 'Iri folds the prophecy into a paper boat and asks you where it should sail.',
  },
  {
    name: 'The Scarlet Measure',
    rival: 'Rook, Crane Executor',
    edict: 'fury',
    text: 'Breaking a law also strengthens every remaining enemy attack by 3.',
    story: 'The executioner measures every exception to the breadth of a feather.',
    ending: 'The blade becomes a quill. Rook insists that this is still precise work.',
  },
  {
    name: 'The Last Testament',
    rival: 'Namar, Ink-Crowned Lion',
    edict: 'sovereign',
    text: 'Each Verdict erases one of your sealed laws. Break it first or lose its remaining charges.',
    story: 'The king wrote the first law: all other laws must end with him.',
    ending:
      'There is no final signature. The book remains open, and the next page belongs to everyone.',
  },
] as const;
export const BEATS = ['Opening', 'Counter', 'Verdict'] as const;
export const ENCOUNTERS = Array.from({ length: 48 }, (_, id) => ({
  id,
  house: Math.floor(id / 6),
  rank: id % 6,
  boss: id % 6 === 5,
  name:
    id % 6 === 5
      ? HOUSES[Math.floor(id / 6)].rival
      : [
          'The Toll Keeper',
          'An Unpaid Witness',
          'The Bound Herald',
          'A Broken Notary',
          'The House Champion',
        ][id % 6],
}));
export const EFFECT_WORDS: Record<keyof Effect, string> = {
  hit: 'damage',
  guard: 'guard',
  heal: 'healing',
  draw: 'draw',
  burn: 'burn',
  poison: 'poison',
  weak: 'weak',
  expose: 'expose',
  energy: 'energy',
  thorns: 'thorns',
  cleanse: 'cleanse',
  rupture: 'damage per enemy affliction',
  bash: 'damage per guard',
  chain: 'extra damage after same-school clause',
  dispel: 'remove enemy guard',
  mend: 'debt removed',
};
export function cardText(card: Card, upgraded = false) {
  return Object.entries(card.effect)
    .map(
      ([k, v]) =>
        `${v + (upgraded && ['hit', 'guard', 'heal', 'burn', 'poison'].includes(k) ? 2 : 0)} ${EFFECT_WORDS[k as keyof Effect]}`,
    )
    .join(' · ');
}
