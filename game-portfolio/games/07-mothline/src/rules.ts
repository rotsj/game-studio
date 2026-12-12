export type Kind = 'scout' | 'tank' | 'fast' | 'shade' | 'armored';
export type Moth = { id: number; x: number; y: number; hp: number; kind: Kind };
export type Lamp = {
  slot: number;
  kind: 'amber' | 'moon' | 'prism';
  level: number;
  branch: 'wide' | 'hot' | 'pull' | 'slow' | 'beam' | 'burst';
};
export type Garden = {
  version: 3;
  garden: number;
  energy: number;
  wave: number;
  health: number;
  status: 'build' | 'wave' | 'win' | 'loss';
  lamps: Lamp[];
  moths: Moth[];
  time: number;
  kills: number;
  bonus: number;
  /** Runtime combat telemetry. Optional so version-3 saves remain loadable. */
  score?: number;
  chain?: number;
  bestChain?: number;
  risk?: boolean;
  waveBonus?: number;
};
export type Route = 'meadow' | 'switchback' | 'crosswind' | 'split';
export const gardens = Array.from(
  { length: 20 },
  (_, i) =>
    [
      'Moonpetal Verge',
      'Nightglass Canal',
      'Orchid Afterdark',
      'Lanternroot Steps',
      'Mothmilk Crossing',
      'Prism Orchard',
      'Thornshade Maze',
      'Starfall Run',
      'Petal Battery',
      'Clover Eclipse',
      'Nocturne Loop',
      'Lunar Bell Lookout',
      'Mosslight Circuit',
      'Dewpool Terrace',
      'Firefly Fork',
      'Silverwing Verge',
      'Moonvine Track',
      'Bloomshade Works',
      'Nightfruit Wall',
      'The Grand Conservatory',
    ][i],
);
export const routeFor = (garden: number): Route =>
  (['meadow', 'switchback', 'crosswind', 'split'] as Route[])[garden % 4];
export const blockedSlots = (garden: number) =>
  garden === 0
    ? []
    : routeFor(garden) === 'meadow'
      ? [6, 10]
      : routeFor(garden) === 'switchback'
        ? [5, 9]
        : routeFor(garden) === 'crosswind'
          ? [4, 7]
          : [0, 3, 12, 15];
export const stats: Record<Kind, [number, number]> = {
  scout: [4, 0.48],
  tank: [10, 0.28],
  fast: [2.5, 0.8],
  shade: [5, 0.42],
  armored: [14, 0.24],
};
export const initial = (garden = 0): Garden => ({
  version: 3,
  garden,
  energy: 10,
  wave: 0,
  health: 10,
  status: 'build',
  lamps: [],
  moths: [],
  time: 0,
  kills: 0,
  bonus: 0,
  score: 0,
  chain: 0,
  bestChain: 0,
  risk: false,
  waveBonus: 0,
});
/** The garden family forecasts the enemy pressure used by `release`. */
export const modifierFor = (garden: number) =>
  ['first light', 'armored brood', 'shade wings', 'rapid flutter', 'heavy chrysalis'][
    Math.min(4, Math.floor(garden / 4))
  ];
export const totalMoths = (g: Pick<Garden, 'garden' | 'wave'>, risk = false) =>
  6 + g.wave * 2 + Math.floor(g.garden / 2) + (risk ? 3 + Math.floor(g.wave / 2) : 0);
/** The displayed score multiplier, capped so a long wave cannot run away. */
export const multiplierFor = (chain: number) => Math.min(6, 1 + Math.floor(Math.max(0, chain) / 4));
/**
 * Bonus added to the 4-light between-wave grant: base 1, +3 for a risk wave, +1 per five-chain,
 * +1 for 8+ glass, and +1 per 3 unspent sun (maximum 4). This makes saving light
 * valuable, but caps hoarding and leaves upgrades as the stronger immediate defense.
 */
export const waveBonusFor = (g: Pick<Garden, 'risk' | 'bestChain' | 'health' | 'energy'>) =>
  1 +
  (g.risk ? 3 : 0) +
  Math.floor((g.bestChain ?? 0) / 5) +
  (g.health >= 8 ? 1 : 0) +
  Math.min(4, Math.floor(g.energy / 3));
const telemetry = (g: Garden) => ({
  score: g.score ?? 0,
  chain: g.chain ?? 0,
  bestChain: g.bestChain ?? 0,
  risk: g.risk ?? false,
  waveBonus: g.waveBonus ?? 0,
});
export const position = (slot: number) => ({
  x: (slot % 4) + 0.5,
  y: Math.floor(slot / 4) * 1.1 + 0.8,
});
export const cost = (kind: Lamp['kind']) => (kind === 'amber' ? 3 : kind === 'moon' ? 2 : 4);
export const waves = (g: Garden) => 3 + Math.floor(g.garden / 5);
export const pathX = (garden: number, y: number, id = 0) => {
  const r = routeFor(garden);
  if (r === 'meadow') return 2 + Math.sin(y * 1.4 + garden) * 0.65;
  if (r === 'switchback') return y < 1.5 ? 0.65 : y < 3 ? 3.35 : 0.65;
  if (r === 'crosswind') return 2 + Math.sin(y * 2.6 + id) * 1.25;
  return y < 2.4 ? (id % 2 ? 1 : 3) : 2;
};
export function place(g: Garden, slot: number, kind: Lamp['kind']): Garden {
  return g.status === 'build' &&
    Number.isInteger(slot) &&
    slot >= 0 &&
    slot < 16 &&
    !blockedSlots(g.garden).includes(slot) &&
    !g.lamps.some((l) => l.slot === slot) &&
    g.energy >= cost(kind)
    ? {
        ...g,
        energy: g.energy - cost(kind),
        lamps: [
          ...g.lamps,
          {
            slot,
            kind,
            level: 1,
            branch: kind === 'amber' ? 'wide' : kind === 'moon' ? 'pull' : 'beam',
          },
        ],
      }
    : g;
}
export function upgrade(g: Garden, slot: number, branch?: Lamp['branch']): Garden {
  const l = g.lamps.find((x) => x.slot === slot);
  const allowed =
    l?.kind === 'amber'
      ? ['wide', 'hot']
      : l?.kind === 'moon'
        ? ['pull', 'slow']
        : ['beam', 'burst'];
  return g.status === 'build' &&
    l &&
    l.level < 3 &&
    g.energy >= 3 &&
    (!branch || allowed.includes(branch))
    ? {
        ...g,
        energy: g.energy - 3,
        lamps: g.lamps.map((x) =>
          x.slot === slot ? { ...x, level: x.level + 1, branch: branch ?? x.branch } : x,
        ),
      }
    : g;
}
export function sell(g: Garden, slot: number): Garden {
  const l = g.lamps.find((x) => x.slot === slot);
  return g.status === 'build' && l
    ? {
        ...g,
        energy: g.energy + Math.max(1, cost(l.kind) - 1) + (l.level - 1) * 2,
        lamps: g.lamps.filter((x) => x.slot !== slot),
      }
    : g;
}
export function release(g: Garden, risk = false): Garden {
  if (!g.lamps.length || g.status !== 'build') return g;
  const n = totalMoths(g, risk);
  const moths = Array.from({ length: n }, (_, i) => {
    const k = i + g.wave * 2,
      theme = Math.floor(g.garden / 4);
    const kind: Kind =
      theme === 1 && k % 3 === 0
        ? 'armored'
        : theme === 2 && k % 3 === 0
          ? 'shade'
          : theme === 3 && k % 2 === 0
            ? 'fast'
            : theme === 4 && k % 3 === 0
              ? 'armored'
              : g.garden >= 4 && k % 7 === 0
                ? 'armored'
                : g.garden >= 2 && k % 6 === 0
                  ? 'shade'
                  : k % 5 === 0
                    ? 'tank'
                    : k % 3 === 0
                      ? 'fast'
                      : 'scout';
    return {
      id: i,
      x: pathX(g.garden, 0, i),
      y: -i * 0.42,
      hp: stats[kind][0] * (1 + g.garden * 0.055),
      kind,
    };
  });
  return { ...g, ...telemetry(g), status: 'wave', moths, time: 0, risk, chain: 0, waveBonus: 0 };
}
export type Contact = {
  slot: number;
  kind: Lamp['kind'];
  target: number;
  x: number;
  y: number;
  resisted: boolean;
};
export function rangeFor(lamp: Lamp) {
  if (lamp.kind === 'prism') return { x: lamp.branch === 'beam' ? 0.5 : 0.8, y: 2.2 };
  const radius =
    lamp.kind === 'moon'
      ? (lamp.branch === 'pull' ? 1.9 : 1.4) + lamp.level * 0.2
      : (lamp.branch === 'wide' ? 1.6 : 1.15) + lamp.level * 0.08;
  return { x: radius, y: radius };
}
export function tick(g: Garden, dt = 0.05, observe?: (contact: Contact) => void): Garden {
  if (g.status !== 'wave') return g;
  dt = Math.min(0.1, Math.max(0, dt));
  const meta = telemetry(g);
  let health = g.health,
    kills = g.kills,
    chain = meta.chain,
    score = meta.score,
    bestChain = meta.bestChain;
  const moths = g.moths.flatMap((m) => {
    let x = m.x,
      y = m.y,
      hp = m.hp,
      speed = stats[m.kind][1] * (1 + g.garden * 0.022);
    if (y >= 0) {
      x += (pathX(g.garden, y, m.id) - x) * dt * 2;
      for (const l of g.lamps) {
        const p = position(l.slot),
          dx = p.x - x,
          dy = p.y - y,
          d = Math.hypot(dx, dy);
        const range = rangeFor(l);
        const reaches =
          l.kind === 'prism' ? Math.abs(dx) < range.x && Math.abs(dy) < range.y : d < range.x;
        if (!reaches) continue;
        observe?.({
          slot: l.slot,
          kind: l.kind,
          target: m.id,
          x,
          y,
          resisted: l.kind === 'amber' && (m.kind === 'shade' || m.kind === 'armored'),
        });
        if (l.kind === 'moon') {
          x += dx * dt * (l.branch === 'pull' ? 0.6 + l.level * 0.3 : 0.4 + l.level * 0.15);
          speed *= l.branch === 'slow' ? 0.65 - l.level * 0.09 : 0.68 - l.level * 0.045;
        }
        if (l.kind === 'amber' && m.kind !== 'shade')
          hp -=
            dt *
            (l.branch === 'hot' ? 4.1 + l.level * 3 : 3.1 + l.level * 1.6) *
            (m.kind === 'armored' ? 0.18 : 1);
        if (l.kind === 'prism')
          hp -= dt * (l.branch === 'burst' ? 4.4 + l.level * 1.7 : 5 + l.level * 2);
      }
    }
    y += speed * dt;
    if (hp <= 0) {
      kills++;
      // Mixed light creates a resonance bonus: moon control + either damage lamp.
      const near = g.lamps.filter((l) => {
        const p = position(l.slot);
        return Math.hypot(p.x - x, p.y - y) < 2;
      });
      const resonant = near.some((l) => l.kind === 'moon') && near.some((l) => l.kind !== 'moon');
      chain += resonant ? 2 : 1;
      bestChain = Math.max(bestChain, chain);
      score += (10 + (resonant ? 8 : 0)) * multiplierFor(chain) * (meta.risk ? 2 : 1);
      return [];
    }
    if (y >= 5) {
      health--;
      chain = 0;
      return [];
    }
    return [{ ...m, x, y, hp }];
  });
  if (health <= 0)
    return { ...g, health: 0, moths, kills, chain, bestChain, score, status: 'loss' };
  if (!moths.length) {
    const waveBonus = waveBonusFor({ ...g, ...meta, health, bestChain });
    const cleared = { ...g, health, moths, kills, chain, bestChain, score, waveBonus };
    return g.wave + 1 >= waves(g)
      ? { ...cleared, bonus: health >= 8 ? 1 : 0, status: 'win' }
      : {
          ...cleared,
          wave: g.wave + 1,
          energy: g.energy + 4 + waveBonus,
          status: 'build',
          risk: false,
        };
  }
  return { ...g, health, moths, kills, chain, bestChain, score, time: g.time + dt };
}
export const medal = (g: Garden) =>
  g.status !== 'win' ? 0 : g.health === 10 && g.bonus ? 3 : g.health >= 6 ? 2 : 1;
export function validGarden(v: unknown): v is Garden {
  if (!v || typeof v !== 'object') return false;
  const g = v as Garden;
  return (
    g.version === 3 &&
    Number.isInteger(g.garden) &&
    g.garden >= 0 &&
    g.garden < gardens.length &&
    ['build', 'wave', 'win', 'loss'].includes(g.status) &&
    ['energy', 'wave', 'health', 'time', 'kills', 'bonus'].every(
      (k) => Number.isFinite(g[k as keyof Garden]) && Number(g[k as keyof Garden]) >= 0,
    ) &&
    g.health <= 10 &&
    g.wave < waves(g) &&
    ['score', 'chain', 'bestChain', 'waveBonus'].every(
      (k) =>
        g[k as keyof Garden] === undefined ||
        (Number.isFinite(g[k as keyof Garden]) && Number(g[k as keyof Garden]) >= 0),
    ) &&
    (g.risk === undefined || typeof g.risk === 'boolean') &&
    Array.isArray(g.lamps) &&
    g.lamps.length <= 16 &&
    new Set(g.lamps.map((l) => l?.slot)).size === g.lamps.length &&
    g.lamps.every(
      (l) =>
        !!l &&
        typeof l === 'object' &&
        Number.isInteger(l.slot) &&
        l.slot >= 0 &&
        l.slot < 16 &&
        ['amber', 'moon', 'prism'].includes(l.kind) &&
        Number.isInteger(l.level) &&
        l.level >= 1 &&
        l.level <= 3 &&
        (l.kind === 'amber'
          ? ['wide', 'hot']
          : l.kind === 'moon'
            ? ['pull', 'slow']
            : ['beam', 'burst']
        ).includes(l.branch),
    ) &&
    Array.isArray(g.moths) &&
    g.moths.length <= 40 &&
    g.moths.every(
      (m) =>
        !!m &&
        typeof m === 'object' &&
        Number.isFinite(m.x) &&
        m.x >= 0 &&
        m.x <= 4 &&
        Number.isFinite(m.y) &&
        m.y >= -20 &&
        m.y <= 5 &&
        Number.isFinite(m.hp) &&
        m.hp > 0 &&
        m.hp < 30 &&
        ['scout', 'tank', 'fast', 'shade', 'armored'].includes(m.kind),
    )
  );
}
