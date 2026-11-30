export type BlockKind = 'ore' | 'armor' | 'anchor' | 'glass' | 'splitter' | 'volatile' | 'gravity';
export type ToolId =
  | 'drill'
  | 'prism'
  | 'scatter'
  | 'bore'
  | 'magnet'
  | 'phase'
  | 'echo'
  | 'fuse'
  | 'tether'
  | 'rime'
  | 'recycler'
  | 'comet';

export type Tool = { id: ToolId; name: string; unlock: number; cost: number; description: string };
export const TOOLS: Tool[] = [
  {
    id: 'drill',
    name: 'Deep Drill',
    unlock: 0,
    cost: 0,
    description: 'A heavier core deals +1 collision damage.',
  },
  {
    id: 'prism',
    name: 'Prism Core',
    unlock: 3,
    cost: 18,
    description: 'The first wall bounce splits light damage to nearby glass.',
  },
  {
    id: 'scatter',
    name: 'Scatter Rack',
    unlock: 6,
    cost: 26,
    description: 'Launch one extra, lighter core in each volley.',
  },
  {
    id: 'bore',
    name: 'Bore Teeth',
    unlock: 9,
    cost: 34,
    description: 'Pierces a damaged block once before bouncing.',
  },
  {
    id: 'magnet',
    name: 'Ferrite Loop',
    unlock: 13,
    cost: 42,
    description: 'Draws cores toward crystals and exposed ore.',
  },
  {
    id: 'phase',
    name: 'Phase Seal',
    unlock: 17,
    cost: 50,
    description: 'First armor collision ignores its plating.',
  },
  {
    id: 'echo',
    name: 'Echo Casing',
    unlock: 21,
    cost: 58,
    description: 'Every third collision repeats one point of damage.',
  },
  {
    id: 'fuse',
    name: 'Fuse Lattice',
    unlock: 26,
    cost: 66,
    description: 'Volatile blocks chain farther.',
  },
  {
    id: 'tether',
    name: 'Tether Winch',
    unlock: 31,
    cost: 74,
    description: 'Recall returns stalled cores and refunds a fraction of a volley.',
  },
  {
    id: 'rime',
    name: 'Rime Injector',
    unlock: 37,
    cost: 82,
    description: 'Hit blocks slow their local gravity pull.',
  },
  {
    id: 'recycler',
    name: 'Recycler Mouth',
    unlock: 44,
    cost: 90,
    description: 'Destroyed blocks yield an extra crystal.',
  },
  {
    id: 'comet',
    name: 'Comet Housing',
    unlock: 52,
    cost: 100,
    description: 'The final core in a volley grows and strikes harder.',
  },
];

export const PLANETS = [
  {
    name: 'Cinder Shelf',
    color: '#ff9d35',
    accent: '#ffde73',
    rule: 'Loose ore teaches clean angles.',
  },
  {
    name: 'Violet Mantle',
    color: '#a476e8',
    accent: '#f4c7ff',
    rule: 'Armor and glass reward shot order.',
  },
  {
    name: 'Moss Moon',
    color: '#88bf63',
    accent: '#d9f494',
    rule: 'Anchors hold unstable shelves together.',
  },
  {
    name: 'Sable Belt',
    color: '#59617d',
    accent: '#a6e5f1',
    rule: 'Gravity knots bend a direct line.',
  },
  {
    name: 'Ember Vault',
    color: '#df6549',
    accent: '#ffba75',
    rule: 'Volatile clusters can clear a route.',
  },
  {
    name: 'Pearl Drift',
    color: '#7dbdc3',
    accent: '#e5fff1',
    rule: 'Splitters create collateral pressure.',
  },
  {
    name: 'Iron Halo',
    color: '#8b8c96',
    accent: '#ffdf9e',
    rule: 'Mixed defenses demand a loadout.',
  },
  {
    name: 'The Core Below',
    color: '#56356f',
    accent: '#f168b4',
    rule: 'Every behavior combines around a guarded core.',
  },
] as const;

const kinds: BlockKind[] = ['ore', 'armor', 'anchor', 'glass', 'splitter', 'volatile', 'gravity'];
const hash = (n: number) => {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return (x ^ (x >>> 16)) >>> 0;
};
export type LayoutBlock = {
  id: string;
  x: number;
  y: number;
  hp: number;
  kind: BlockKind;
  crystal: number;
  core?: boolean;
};
export type SectorSpec = {
  id: number;
  planet: number;
  title: string;
  blocks: LayoutBlock[];
  volley: number;
  target: number;
  seed: number;
};

/** Each sector uses a physical arrangement; the ID is deliberately excluded from fingerprints. */
export function sectorFor(id: number, seed = 0): SectorSpec {
  const planet = Math.max(0, Math.min(7, Math.floor(id / 8))),
    local = id % 8,
    h = hash(seed + id * 92821),
    blocks: LayoutBlock[] = [];
  const columns = 5 + (local % 3),
    rows = 3 + (planet % 3);
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < columns; col++) {
      if ((row + col + local) % 7 === 5) continue;
      const jitter = ((hash(h + row * 31 + col * 17) % 9) - 4) * 3;
      const x = 78 + col * (264 / (columns - 1)) + jitter,
        y = 100 + row * 54 + (hash(h + col * 13 + row * 7) % 9);
      let kind: BlockKind =
        planet === 0
          ? row === 0 && col % 3 === 0
            ? 'glass'
            : 'ore'
          : kinds[(h + row * 5 + col * 3 + planet + local) % kinds.length];
      if (planet === 7 && row === 0 && col === Math.floor(columns / 2)) kind = 'anchor';
      const hp =
        kind === 'armor'
          ? 5 + planet
          : kind === 'anchor'
            ? 6 + planet
            : kind === 'glass'
              ? 1
              : kind === 'gravity'
                ? 4 + planet
                : 3 + planet + ((row + col) % 2);
      blocks.push({
        id: `${id}-${row}-${col}`,
        x,
        y,
        hp,
        kind,
        crystal: 1 + (kind === 'glass' ? 1 : 0),
      });
    }
  // The core sits on the low rim: it is physically reachable with a legal angled shot,
  // while the surrounding shelf turns a straight centre launch into a poor solution.
  const core = blocks[blocks.length - 1];
  if (core) {
    core.core = true;
    core.kind = 'ore';
    core.hp = 3;
    // An offset lower-rim core gives every sector an honest, angle-dependent route.
    // The rest of the grid still supplies the optional support, chain, and crystal puzzle.
    core.x = local % 2 === 0 ? 135 : 285;
    core.y = 500;
  }
  // The second half stops being a naked-core gallery. A straight core line meets an
  // armored keel; the side volatile is an actual physical weak point whose blast
  // severs the shelf and leaves an angled route to the core.
  if (id >= 16 && core) {
    core.x = 210;
    core.y = 285;
    core.hp = 10 + planet;
    const side = local % 2 === 0 ? 112 : 308,
      other = 420 - side;
    blocks.push(
      { id: `${id}-keel`, x: 210, y: 390, hp: 18 + planet, kind: 'armor', crystal: 3 },
      { id: `${id}-charge`, x: side, y: 430, hp: 3, kind: 'volatile', crystal: 3 },
      { id: `${id}-brace-a`, x: side, y: 385, hp: 3 + planet, kind: 'ore', crystal: 2 },
      { id: `${id}-brace-b`, x: other, y: 385, hp: 3 + planet, kind: 'splitter', crystal: 2 },
      { id: `${id}-shelf-a`, x: side + 32, y: 340, hp: 3 + planet, kind: 'ore', crystal: 2 },
      { id: `${id}-shelf-b`, x: other - 32, y: 340, hp: 3 + planet, kind: 'glass', crystal: 2 },
    );
  }
  return {
    id,
    planet,
    title: `${PLANETS[planet].name} · ${local + 1}`,
    blocks,
    volley: 4 + Math.floor(planet / 2),
    target: Math.max(1, Math.floor(blocks.length * 0.35)),
    seed: h,
  };
}
export const SECTORS = Array.from({ length: 64 }, (_, id) => sectorFor(id));
export function layoutFingerprint(spec: SectorSpec) {
  return JSON.stringify(
    spec.blocks.map((b) => [Math.round(b.x), Math.round(b.y), b.hp, b.kind, b.core ? 1 : 0]),
  );
}
