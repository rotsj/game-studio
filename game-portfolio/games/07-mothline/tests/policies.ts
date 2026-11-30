import { initial, place, upgrade, release, tick, type Garden, type Lamp } from '../src/rules';
export type Build = {
  name: string;
  lamps: [number, Lamp['kind']][];
  upgrades: [number, Lamp['branch']][];
};
export const builds: Build[] = [
  {
    name: 'switchback lock',
    lamps: [
      [4, 'moon'],
      [8, 'prism'],
      [12, 'prism'],
    ],
    upgrades: [
      [8, 'beam'],
      [12, 'beam'],
      [8, 'beam'],
      [12, 'beam'],
      [4, 'slow'],
    ],
  },
  {
    name: 'upper choke',
    lamps: [
      [1, 'moon'],
      [0, 'prism'],
      [4, 'prism'],
    ],
    upgrades: [
      [4, 'burst'],
      [0, 'beam'],
      [4, 'burst'],
      [0, 'beam'],
      [1, 'slow'],
    ],
  },
  {
    name: 'central funnel',
    lamps: [
      [5, 'moon'],
      [6, 'prism'],
      [9, 'amber'],
    ],
    upgrades: [
      [6, 'beam'],
      [6, 'beam'],
      [5, 'slow'],
      [9, 'hot'],
      [5, 'slow'],
    ],
  },
  {
    name: 'twin beams',
    lamps: [
      [5, 'moon'],
      [6, 'prism'],
      [10, 'prism'],
    ],
    upgrades: [
      [6, 'beam'],
      [10, 'beam'],
      [6, 'beam'],
      [10, 'beam'],
      [5, 'pull'],
    ],
  },
  {
    name: 'left bank',
    lamps: [
      [4, 'moon'],
      [5, 'prism'],
      [9, 'prism'],
    ],
    upgrades: [
      [5, 'beam'],
      [9, 'beam'],
      [5, 'beam'],
      [9, 'beam'],
      [4, 'slow'],
    ],
  },
  {
    name: 'right bank',
    lamps: [
      [7, 'moon'],
      [6, 'prism'],
      [10, 'prism'],
    ],
    upgrades: [
      [6, 'beam'],
      [10, 'beam'],
      [6, 'beam'],
      [10, 'beam'],
      [7, 'slow'],
    ],
  },
  {
    name: 'wide spectrum',
    lamps: [
      [5, 'moon'],
      [6, 'prism'],
      [10, 'prism'],
    ],
    upgrades: [
      [6, 'burst'],
      [10, 'burst'],
      [6, 'burst'],
      [10, 'burst'],
      [5, 'slow'],
    ],
  },
  {
    name: 'split pull',
    lamps: [
      [9, 'moon'],
      [5, 'prism'],
      [6, 'prism'],
    ],
    upgrades: [
      [5, 'burst'],
      [6, 'burst'],
      [5, 'burst'],
      [6, 'burst'],
      [9, 'pull'],
    ],
  },
];
export function simulate(room: number, build: Build | 'legacy') {
  let g = initial(room),
    actions: { wave: number; slot: number; branch?: Lamp['branch']; kind?: Lamp['kind'] }[] = [];
  for (const [slot, kind] of build === 'legacy'
    ? ([
        [5, 'amber'],
        [6, 'amber'],
        [9, 'amber'],
      ] as [number, Lamp['kind']][])
    : build.lamps) {
    g = place(g, slot, kind);
    actions.push({ wave: 0, slot, kind });
  }
  for (let n = 0; n < 18000 && !['win', 'loss'].includes(g.status); n++) {
    if (g.status === 'wave') g = tick(g);
    else {
      if (build === 'legacy') {
        if (g.lamps.length < 4 && g.energy >= 3) {
          g = place(g, 10, 'amber');
          if (g.lamps.some((l) => l.slot === 10))
            actions.push({ wave: g.wave, slot: 10, kind: 'amber' });
        } else {
          const l = g.lamps.find((l) => l.level < 3);
          if (l && g.energy >= 3) {
            g = upgrade(g, l.slot);
            actions.push({ wave: g.wave, slot: l.slot, branch: 'wide' });
          }
        }
      } else if (g.wave) {
        const entry = build.upgrades[g.wave - 1];
        if (entry) {
          const [slot, branch] = entry;
          const after = upgrade(g, slot, branch);
          if (after !== g) actions.push({ wave: g.wave, slot, branch });
          g = after;
        }
      }
      g = release(g);
    }
  }
  return { garden: g, actions };
}
export function bestBuild(room: number) {
  return builds
    .map((build) => ({ build, ...simulate(room, build) }))
    .sort(
      (a, b) =>
        Number(b.garden.status === 'win') - Number(a.garden.status === 'win') ||
        b.garden.health - a.garden.health,
    )[0];
}
