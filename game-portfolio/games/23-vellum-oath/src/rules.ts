import { DeterministicPRNG } from '@nullbound/core';
import {
  CARDS,
  CARD,
  SCHOOLS,
  HOUSES,
  ENCOUNTERS,
  type School,
  type Effect,
  BEATS,
} from './content';
export type Mode = 'campaign' | 'expedition' | 'daily' | 'endless';
export type Status = 'battle' | 'reward' | 'chapter' | 'won' | 'lost';
export type Career = {
  version: 1;
  unlocked: number;
  medals: number[];
  discovered: string[];
  wins: number;
  losses: number;
  duels: number;
  best: number;
  daily: Record<string, number>;
  ascension: number;
};
export type Law = { id: string; charges: number };
export type Run = {
  version: 1;
  mode: Mode;
  school: School;
  seed: number;
  rng: number;
  stage: number;
  start: number;
  depth: number;
  ascension: number;
  route: 'open' | 'bold' | 'sheltered';
  hp: number;
  maxHp: number;
  guard: number;
  poison: number;
  energy: number;
  debt: number;
  thorns: number;
  beat: number;
  played: number;
  firstAttack: boolean;
  lastSchool: string;
  deck: string[];
  upgrades: string[];
  draw: string[];
  hand: string[];
  discard: string[];
  laws: Law[];
  enemy: {
    hp: number;
    maxHp: number;
    guard: number;
    burn: number;
    poison: number;
    weak: number;
    expose: number;
    fury: number;
  };
  status: Status;
  coins: number;
  offers: string[];
  turns: number;
  breaks: number;
  log: string[];
  history: { stage: number; turns: number; hp: number; breaks: number }[];
  day: string;
  rewarded: boolean;
};
export const freshCareer = (): Career => ({
  version: 1,
  unlocked: 0,
  medals: Array(48).fill(0),
  discovered: [],
  wins: 0,
  losses: 0,
  duels: 0,
  best: 0,
  daily: {},
  ascension: 0,
});
export const copy = <T>(x: T): T => structuredClone(x);
export function hash(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
function random(r: Run, prng?: DeterministicPRNG) {
  if (prng) {
    const value = prng.nextFloat();
    r.rng = prng.getState();
    return value;
  }
  const local = new DeterministicPRNG(r.rng >>> 0);
  local.setState(r.rng >>> 0);
  const value = local.nextFloat();
  r.rng = local.getState();
  return value;
}
function shuffle(r: Run, list: string[], prng?: DeterministicPRNG) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random(r, prng) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const note = (r: Run, s: string) => {
  r.log.unshift(s);
  r.log = r.log.slice(0, 7);
};
export function chapterAvailable(c: Career, chapter: number) {
  return Number.isInteger(chapter) && chapter >= 0 && chapter < 8 && chapter * 6 <= c.unlocked;
}
export function makeRun(
  school: School,
  mode: Mode = 'campaign',
  seed = 1,
  start = 0,
  ascension = 0,
  day = '',
  prng?: DeterministicPRNG,
): Run {
  const oath = SCHOOLS.find((s) => s.id === school)!;
  const deck = [0, 0, 0, 1, 1, 1, 2, 5, 6, { ember: 14, jade: 3, iron: 9, echo: 10 }[school]].map(
    (n) => `${school}-${n}`,
  );
  // Later unlocked chapters start with a coherent, fixed sideboard; no currency or rewards are invented.
  if (start > 0) deck.push(`${school}-7`, `${school}-8`, `${school}-13`);
  const stream = prng ?? new DeterministicPRNG(seed >>> 0);
  const r: Run = {
    version: 1,
    mode,
    school,
    seed: seed >>> 0,
    rng: stream.getState(),
    stage: start,
    start,
    depth: 0,
    ascension: Math.max(0, Math.min(8, ascension)),
    route: 'open',
    hp: oath.hp,
    maxHp: oath.hp,
    guard: 0,
    poison: 0,
    energy: 0,
    debt: 0,
    thorns: 0,
    beat: 0,
    played: 0,
    firstAttack: true,
    lastSchool: '',
    deck,
    upgrades: [],
    draw: [],
    hand: [],
    discard: [],
    laws: [],
    enemy: { hp: 1, maxHp: 1, guard: 0, burn: 0, poison: 0, weak: 0, expose: 0, fury: 0 },
    status: 'battle',
    coins: 0,
    offers: [],
    turns: 0,
    breaks: 0,
    log: [],
    history: [],
    day,
    rewarded: false,
  };
  beginDuel(r, stream);
  return r;
}
export const houseOf = (r: Run) => HOUSES[Math.floor((r.stage % 48) / 6)];
export const isBoss = (r: Run) => r.stage % 6 === 5;
export function intent(r: Run, offset = 0) {
  const beat = (r.beat + offset) % 3,
    rank = r.stage % 6,
    house = Math.floor((r.stage % 48) / 6),
    boss = isBoss(r);
  const enraged = boss && r.enemy.hp <= r.enemy.maxHp / 2;
  const cadence = [
    [5, 3, 9],
    [3, 9, 7],
    [6, 4, 8],
    [6, 5, 10],
    [7, 4, 10],
    [10, 8, 14],
  ][rank];
  let damage = cadence[beat] + house + r.ascension + r.enemy.fury + (enraged ? 3 : 0);
  if (r.route === 'bold') damage += 2;
  if (r.route === 'sheltered') damage = Math.max(1, damage - 1);
  if (houseOf(r).edict === 'echo' && beat === 2) damage += r.laws.length * 3;
  if (r.enemy.weak > offset) damage = Math.ceil(damage * 0.65);
  const rankRule =
    rank === 3 && beat === 2
      ? 'shatter guard'
      : rank === 4 && beat === 1
        ? 'restore 5 heart'
        : rank === 2
          ? 'fortified counter'
          : '';
  return {
    beat: BEATS[beat],
    damage,
    guard: rank === 2 ? (beat === 2 ? 0 : 10) : beat === 1 ? 5 + rank : 0,
    rankRule,
    special:
      beat === 0 && houseOf(r).edict === 'venom'
        ? '2 poison'
        : beat === 2 && houseOf(r).edict === 'sovereign'
          ? 'erase oldest law'
          : enraged
            ? 'boss awakened'
            : '',
    enraged,
  };
}
function drawCards(r: Run, n: number, prng?: DeterministicPRNG) {
  for (let i = 0; i < n && r.hand.length < 8; i++) {
    if (!r.draw.length) {
      if (!r.discard.length) break;
      r.draw = shuffle(r, r.discard, prng);
      r.discard = [];
    }
    r.hand.push(r.draw.pop()!);
  }
}
function beginDuel(r: Run, prng?: DeterministicPRNG) {
  const rank = r.stage % 6,
    house = Math.floor((r.stage % 48) / 6),
    hp =
      27 +
      rank * 7 +
      house * 7 +
      (isBoss(r) ? 22 : 0) +
      r.ascension * 3 +
      (r.mode === 'endless' ? r.depth * 2 : 0) +
      (r.route === 'bold' ? 6 : r.route === 'sheltered' ? -3 : 0);
  r.enemy = {
    hp,
    maxHp: hp,
    guard: houseOf(r).edict === 'armor' ? 5 : 0,
    burn: 0,
    poison: 0,
    weak: 0,
    expose: 0,
    fury: 0,
  };
  r.guard = 0;
  r.poison = 0;
  r.debt = 0;
  r.thorns = 0;
  r.beat = 0;
  r.played = 0;
  r.firstAttack = true;
  r.lastSchool = '';
  r.laws = [];
  r.draw = shuffle(r, r.deck, prng);
  r.hand = [];
  r.discard = [];
  r.status = 'battle';
  r.rewarded = false;
  r.offers = [];
  r.energy = r.school === 'echo' ? 4 : 3;
  drawCards(r, 5, prng);
  note(r, `${ENCOUNTERS[r.stage % 48].name}. Read the three-beat intent.`);
}
export function cost(r: Run, id: string) {
  return (
    CARD[id].cost +
    Number(
      houseOf(r).edict === 'silence' &&
        r.beat % 3 === 1 &&
        !!CARD[id].effect.draw &&
        r.played === 0,
    )
  );
}
function damageEnemy(r: Run, n: number, piercing = false) {
  n = Math.max(0, Math.floor(n * (r.enemy.expose > 0 ? 1.4 : 1)));
  const absorbed = piercing ? 0 : Math.min(n, r.enemy.guard);
  r.enemy.guard -= absorbed;
  r.enemy.hp = Math.max(0, r.enemy.hp - n + absorbed);
}
function damagePlayer(r: Run, n: number, piercing = false) {
  const absorbed = piercing ? 0 : Math.min(n, r.guard);
  r.guard -= absorbed;
  r.hp = Math.max(0, r.hp - n + absorbed);
}
function victory(r: Run, prng?: DeterministicPRNG) {
  if (r.enemy.hp > 0) return false;
  r.status = 'reward';
  const earnedPlay = r.turns > 0 || r.played > 0;
  const inkBonus = earnedPlay ? r.energy * 2 : 0;
  const unbrokenBonus = earnedPlay && r.breaks === 0 ? 3 : 0;
  r.coins +=
    8 +
    Math.floor(r.stage / 6) +
    (isBoss(r) ? 8 : 0) +
    (r.route === 'bold' ? 5 : 0) +
    inkBonus +
    unbrokenBonus;
  r.history.push({ stage: r.stage, turns: r.beat + 1, hp: r.hp, breaks: r.breaks });
  r.offers = offers(r, prng);
  note(
    r,
    inkBonus || unbrokenBonus
      ? `Rival yields! +${inkBonus + unbrokenBonus} bonus seals (cadence & ink).`
      : 'The rival yields. Choose one revision before the next duel.',
  );
  return true;
}
function loss(r: Run) {
  if (r.hp > 0) return false;
  r.status = 'lost';
  note(r, 'Your signature fades. The unlocked chapters and discoveries remain.');
  return true;
}
export function previewCard(r: Run, index: number) {
  const id = r.hand[index];
  if (!id) return null;
  const c = CARD[id];
  const e: Effect = { ...c.effect };
  if (r.upgrades.includes(id))
    for (const key of ['hit', 'guard', 'heal', 'burn', 'poison'] as const) if (e[key]) e[key]! += 2;
  const cadence = r.played;
  const resonance = r.laws.some((l) => CARD[l.id].school === c.school);
  const rawForce =
    (e.hit ?? 0) +
    (e.bash ?? 0) * r.guard +
    (e.rupture ?? 0) * (r.enemy.burn + r.enemy.poison) +
    (e.chain && r.lastSchool === c.school ? e.chain : 0);
  const force =
    rawForce > 0
      ? rawForce +
        (r.school === 'ember' && r.firstAttack ? 3 : 0) +
        cadence +
        (resonance ? 2 : 0)
      : 0;
  const guard =
    (e.guard ?? 0) > 0
      ? (e.guard ?? 0) + (rawForce === 0 ? cadence : 0) + (resonance ? 2 : 0)
      : 0;
  const estimatedDamage = force > 0 ? Math.max(0, Math.floor(force * (r.enemy.expose > 0 ? 1.4 : 1))) : 0;
  return {
    cost: cost(r, id),
    cadence,
    resonance,
    estimatedDamage,
    guard,
    sealCharges: r.upgrades.includes(id) ? 4 : 3,
    sealLaw: c.law,
  };
}
export function playCard(r: Run, index: number, prng?: DeterministicPRNG) {
  if (
    r.status !== 'battle' ||
    r.played >= 8 ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= r.hand.length
  )
    return false;
  const id = r.hand[index],
    c = CARD[id],
    price = cost(r, id);
  if (price > r.energy) return false;
  const e: Effect = { ...c.effect };
  if (r.upgrades.includes(id))
    for (const key of ['hit', 'guard', 'heal', 'burn', 'poison'] as const) if (e[key]) e[key]! += 2;
  const cadence = r.played;
  const resonance = r.laws.some((l) => CARD[l.id].school === c.school);
  r.energy -= price;
  r.hand.splice(index, 1);
  r.discard.push(id);
  r.played++;
  if (e.dispel) r.enemy.guard = 0;
  const rawForce =
    (e.hit ?? 0) +
    (e.bash ?? 0) * r.guard +
    (e.rupture ?? 0) * (r.enemy.burn + r.enemy.poison) +
    (e.chain && r.lastSchool === c.school ? e.chain : 0);
  const force =
    rawForce > 0
      ? rawForce +
        (r.school === 'ember' && r.firstAttack ? 3 : 0) +
        cadence +
        (resonance ? 2 : 0)
      : 0;
  if (force) {
    damageEnemy(r, force);
    r.firstAttack = false;
  }
  const guardGain =
    (e.guard ?? 0) > 0
      ? (e.guard ?? 0) + (rawForce === 0 ? cadence : 0) + (resonance ? 2 : 0)
      : 0;
  r.guard += guardGain;
  r.hp = Math.min(r.maxHp, r.hp + (e.heal ?? 0));
  r.enemy.burn += e.burn ?? 0;
  r.enemy.poison += (e.poison ?? 0) + Number(r.school === 'jade' && !!e.poison);
  r.enemy.weak += e.weak ?? 0;
  r.enemy.expose += e.expose ?? 0;
  r.energy = Math.min(6, r.energy + (e.energy ?? 0));
  r.thorns += e.thorns ?? 0;
  r.poison = Math.max(0, r.poison - (e.cleanse ?? 0));
  r.debt = Math.max(0, r.debt - (e.mend ?? 0));
  drawCards(r, e.draw ?? 0, prng);
  r.lastSchool = c.school;
  if (houseOf(r).edict === 'riposte' && r.played % 3 === 0) damagePlayer(r, 2);
  const tags = [cadence > 0 ? `Cadence +${cadence}` : '', resonance ? 'Resonance +2' : '']
    .filter(Boolean)
    .join(' · ');
  note(r, `${c.name}${r.upgrades.includes(id) ? ' +' : ''} written.${tags ? ` (${tags})` : ''}`);
  if (!loss(r)) victory(r, prng);
  return true;
}
export function sealCard(r: Run, index: number) {
  if (
    r.status !== 'battle' ||
    r.energy < 2 ||
    r.laws.length >= 2 ||
    r.played >= 8 ||
    index < 0 ||
    index >= r.hand.length ||
    !Number.isInteger(index)
  )
    return false;
  const id = r.hand.splice(index, 1)[0];
  r.energy -= 2;
  r.played++;
  r.laws.push({ id, charges: r.upgrades.includes(id) ? 4 : 3 });
  if (houseOf(r).edict === 'tribute') damagePlayer(r, 1, true);
  note(r, `${CARD[id].name} sealed for ${r.laws.at(-1)!.charges} beats.`);
  loss(r);
  return true;
}
export function breakLaw(r: Run, index: number, prng?: DeterministicPRNG) {
  if (r.status !== 'battle' || index < 0 || index >= r.laws.length || !Number.isInteger(index))
    return false;
  const law = r.laws.splice(index, 1)[0];
  r.discard.push(law.id);
  r.debt += 2;
  r.breaks++;
  const inkRefund = law.charges >= 2 ? 1 : 0;
  if (inkRefund) r.energy = Math.min(6, r.energy + inkRefund);
  damageEnemy(r, 7 + law.charges * 2, true);
  if (houseOf(r).edict === 'fury') r.enemy.fury += 3;
  note(
    r,
    `Law broken: ${7 + law.charges * 2} piercing${inkRefund ? ', +1 ink' : ''}, +2 debt next strike.`,
  );
  victory(r, prng);
  return true;
}
export function endBeat(r: Run, prng?: DeterministicPRNG) {
  if (r.status !== 'battle') return false;
  // Afflictions resolve before the telegraphed strike; lethal poison prevents that strike.
  damageEnemy(r, r.enemy.burn + r.enemy.poison, true);
  r.enemy.burn = Math.max(0, r.enemy.burn - 1);
  r.enemy.poison = Math.max(0, r.enemy.poison - 1);
  if (victory(r, prng)) return true;
  const attack = intent(r),
    tribute = houseOf(r).edict === 'tribute' ? r.energy * 2 : 0;
  if (attack.rankRule === 'shatter guard') r.guard = Math.floor(r.guard / 2);
  if (attack.rankRule === 'restore 5 heart') r.enemy.hp = Math.min(r.enemy.maxHp, r.enemy.hp + 5);
  damagePlayer(r, attack.damage + r.debt);
  r.debt = 0;
  damageEnemy(r, r.thorns, true);
  r.thorns = 0;
  if (attack.special === '2 poison') r.poison += 2;
  damagePlayer(r, r.poison, true);
  r.poison = Math.max(0, r.poison - 1);
  if (loss(r)) return true;
  if (victory(r, prng)) return true;
  if (attack.special === 'erase oldest law' && r.laws.length) {
    r.discard.push(r.laws.shift()!.id);
    note(r, 'The Sovereign erased the oldest seal.');
  }
  r.enemy.guard = attack.guard + tribute + (houseOf(r).edict === 'armor' ? 5 : 0);
  r.enemy.weak = Math.max(0, r.enemy.weak - 1);
  r.enemy.expose = Math.max(0, r.enemy.expose - 1);
  r.discard.push(...r.hand);
  r.hand = [];
  r.beat++;
  r.turns++;
  r.guard = r.school === 'iron' ? Math.min(5, r.guard) : 0;
  r.played = 0;
  r.firstAttack = true;
  r.lastSchool = '';
  r.energy = r.school === 'echo' ? 4 : 3;
  if (r.school === 'jade' && r.beat % 3 === 0) r.hp = Math.min(r.maxHp, r.hp + 3);
  for (const law of r.laws) {
    const s = CARD[law.id].school;
    if (s === 'ember') damageEnemy(r, 3, true);
    if (s === 'jade') r.enemy.poison += 2;
    if (s === 'iron') r.guard += 5;
    if (s === 'echo') drawCards(r, 1, prng);
    law.charges--;
  }
  for (const l of r.laws.filter((l) => l.charges <= 0)) r.discard.push(l.id);
  r.laws = r.laws.filter((l) => l.charges > 0);
  if (r.beat > 10) r.enemy.fury += 2;
  drawCards(r, 5, prng);
  note(r, `${BEATS[r.beat % 3]}: ${intent(r).damage} incoming. ${r.energy} energy.`);
  victory(r, prng);
  return true;
}
function offers(r: Run, prng?: DeterministicPRNG) {
  const pool = CARDS.filter((c) => c.rank <= Math.min(2, 1 + Math.floor(r.depth / 3)));
  const result: string[] = [];
  while (result.length < 3) {
    const choices = random(r, prng) < 0.65 ? pool.filter((c) => c.school === r.school) : pool;
    const id = choices[Math.floor(random(r, prng) * choices.length)].id;
    if (!result.includes(id)) result.push(id);
  }
  return result;
}
export function collect(r: Run, c: Career) {
  if (r.rewarded || !['reward', 'lost'].includes(r.status)) return false;
  r.rewarded = true;
  c.discovered = [...new Set([...c.discovered, ...r.deck, ...r.offers])];
  if (r.status === 'lost') {
    c.losses++;
    return true;
  }
  c.duels++;
  c.best = Math.max(c.best, r.depth + 1);
  if (r.mode === 'campaign') {
    const medal = 1 + Number(r.hp >= r.maxHp * 0.55) + Number(r.beat < 7);
    c.medals[r.stage] = Math.max(c.medals[r.stage], medal);
    c.unlocked = Math.max(c.unlocked, Math.min(47, r.stage + 1));
  }
  return true;
}
export function revise(
  r: Run,
  choice: string,
  route: Run['route'] = 'open',
  prng?: DeterministicPRNG,
) {
  if (r.status !== 'reward' || !['open', 'bold', 'sheltered'].includes(route)) return false;
  if (r.offers.includes(choice)) {
    if (r.deck.length >= 36) return false;
    r.deck.push(choice);
  } else if (choice === 'rest') r.hp = Math.min(r.maxHp, r.hp + 13);
  else if (choice.startsWith('refine:')) {
    const id = choice.slice(7);
    if (!r.deck.includes(id) || r.upgrades.includes(id)) return false;
    r.upgrades.push(id);
  } else if (choice.startsWith('purge:')) {
    const id = choice.slice(6),
      at = r.deck.indexOf(id);
    if (at < 0 || r.deck.length <= 8) return false;
    r.deck.splice(at, 1);
  } else return false;
  r.route = route;
  r.hp = Math.min(r.maxHp, r.hp + 3);
  r.depth++;
  if (
    (r.mode === 'campaign' && r.stage === 47) ||
    ((r.mode === 'expedition' || r.mode === 'daily') && r.depth === 12)
  ) {
    r.status = 'won';
    r.rewarded = false;
    return true;
  }
  if (r.mode === 'campaign' && isBoss(r)) {
    r.status = 'chapter';
    return true;
  }
  nextDuel(r, prng);
  return true;
}
export function nextDuel(r: Run, prng?: DeterministicPRNG) {
  r.stage =
    r.mode === 'endless'
      ? (r.stage + 1) % 48
      : r.mode === 'daily' || r.mode === 'expedition'
        ? (Math.floor(r.depth / 3) * 12 + (r.depth % 3) * 2 + 1) % 48
        : r.stage + 1;
  beginDuel(r, prng);
}
export function continueChapter(r: Run, prng?: DeterministicPRNG) {
  if (r.status !== 'chapter') return false;
  nextDuel(r, prng);
  return true;
}
export function finish(r: Run, c: Career) {
  if (r.status !== 'won' || r.rewarded) return false;
  r.rewarded = true;
  c.wins++;
  c.ascension = Math.min(8, Math.max(c.ascension, r.ascension + 1));
  if (r.mode === 'daily')
    c.daily[r.day] = Math.max(c.daily[r.day] ?? 0, r.hp + r.coins + r.depth * 100 - r.turns);
  return true;
}
export function buyRest(r: Run) {
  if (!['reward', 'chapter'].includes(r.status) || r.coins < 12 || r.hp === r.maxHp) return false;
  r.coins -= 12;
  r.hp = Math.min(r.maxHp, r.hp + 14);
  return true;
}
export function validCareer(v: unknown): v is Career {
  const c = v as Career;
  return (
    !!c &&
    c.version === 1 &&
    Number.isInteger(c.unlocked) &&
    c.unlocked >= 0 &&
    c.unlocked < 48 &&
    Array.isArray(c.medals) &&
    c.medals.length === 48 &&
    c.medals.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) &&
    Array.isArray(c.discovered) &&
    c.discovered.every((id) => !!CARD[id]) &&
    ['wins', 'losses', 'duels', 'best', 'ascension'].every(
      (k) => Number.isFinite(c[k as keyof Career]) && Number(c[k as keyof Career]) >= 0,
    ) &&
    Number.isInteger(c.ascension) &&
    c.ascension <= 8 &&
    !!c.daily &&
    !Array.isArray(c.daily) &&
    Object.values(c.daily).every(Number.isFinite)
  );
}
export function validRun(v: unknown): v is Run {
  const r = v as Run;
  return (
    !!r &&
    r.version === 1 &&
    SCHOOLS.some((s) => s.id === r.school) &&
    ['campaign', 'expedition', 'daily', 'endless'].includes(r.mode) &&
    ['battle', 'reward', 'chapter', 'won', 'lost'].includes(r.status) &&
    ['open', 'bold', 'sheltered'].includes(r.route) &&
    [
      'seed',
      'rng',
      'stage',
      'start',
      'depth',
      'ascension',
      'hp',
      'maxHp',
      'guard',
      'poison',
      'energy',
      'debt',
      'thorns',
      'beat',
      'played',
      'coins',
      'turns',
      'breaks',
    ].every((k) => Number.isFinite(r[k as keyof Run]) && Number(r[k as keyof Run]) >= 0) &&
    ['stage', 'start', 'depth', 'ascension', 'beat', 'played', 'seed', 'rng'].every((k) =>
      Number.isInteger(r[k as keyof Run]),
    ) &&
    r.stage < 48 &&
    r.start < 48 &&
    r.ascension <= 8 &&
    r.energy <= 6 &&
    r.played <= 8 &&
    typeof r.rewarded === 'boolean' &&
    typeof r.firstAttack === 'boolean' &&
    r.stage < 48 &&
    r.hp <= r.maxHp &&
    r.maxHp <= 100 &&
    Array.isArray(r.deck) &&
    r.deck.length >= 8 &&
    ['deck', 'draw', 'hand', 'discard', 'offers', 'upgrades'].every(
      (k) =>
        Array.isArray(r[k as keyof Run]) &&
        (r[k as 'deck'] as string[]).length <= 160 &&
        (r[k as 'deck'] as string[]).every((id) => !!CARD[id]),
    ) &&
    !!r.enemy &&
    ['hp', 'maxHp', 'guard', 'burn', 'poison', 'weak', 'expose', 'fury'].every(
      (k) =>
        Number.isFinite(r.enemy[k as keyof Run['enemy']]) && r.enemy[k as keyof Run['enemy']] >= 0,
    ) &&
    r.enemy.maxHp > 0 &&
    r.enemy.hp <= r.enemy.maxHp &&
    Array.isArray(r.laws) &&
    r.laws.length <= 2 &&
    r.laws.every(
      (l) => !!CARD[l.id] && Number.isInteger(l.charges) && l.charges > 0 && l.charges <= 4,
    ) &&
    Array.isArray(r.log) &&
    r.log.every((x) => typeof x === 'string') &&
    Array.isArray(r.history) &&
    r.history.length <= 10000 &&
    typeof r.day === 'string'
  );
}
