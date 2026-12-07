import {
  findShortestPath,
  isGraphSolvable,
  validateTopologyInvariants,
  type TopologyEdge,
  type TopologyGraph,
  type TopologyNode,
  type ValidationReport,
} from '@nullbound/core';

export type Kind =
  | 'road'
  | 'home'
  | 'shop'
  | 'farm'
  | 'factory'
  | 'solar'
  | 'wind'
  | 'park'
  | 'clinic'
  | 'school'
  | 'fire'
  | 'water'
  | 'recycle'
  | 'port'
  | 'hotel'
  | 'lab'
  | 'police'
  | 'market'
  | 'library'
  | 'stadium'
  | 'tower'
  | 'mine'
  | 'dam'
  | 'shelter';
export type Terrain = 'land' | 'water' | 'ridge' | 'marsh' | 'clay' | 'coast';
export const CITY_WIDTH = 6;
export type Cell = { kind?: Kind; terrain?: Terrain };
export type Mode = 'campaign' | 'sandbox' | 'daily';
export type City = {
  scenario: number;
  cells: Cell[];
  cash: number;
  month: number;
  research: number[];
  status: 'active' | 'won' | 'lost';
  tax: number;
  log: string[];
  disaster?: string;
  population?: number;
  happiness?: number;
  mode?: Mode;
  seed?: number;
  combo?: number;
  lastSynergy?: string;
};
export type Building = { kind: Kind; cost: number; effect: string; role: string };
const defs: [Kind, number, string, string][] = [
  ['road', 2, 'Joins the entrance road network.', 'network'],
  ['home', 8, 'Capacity 4; residents need connected utilities.', 'housing'],
  ['shop', 10, 'Commerce and jobs from residents.', 'commerce'],
  ['farm', 7, 'Food production on fertile ground.', 'food'],
  ['factory', 14, 'Jobs with industrial pollution.', 'industry'],
  ['solar', 12, 'Clean power on open land.', 'power'],
  ['wind', 10, 'Ridge/coast renewable power.', 'power'],
  ['park', 6, 'Appeal and pollution absorption.', 'amenity'],
  ['clinic', 12, 'Health coverage in radius 2.', 'health'],
  ['school', 13, 'Education and skilled commerce.', 'education'],
  ['fire', 11, 'Fire coverage in radius 2.', 'safety'],
  ['water', 9, 'Water coverage in radius 3.', 'water'],
  ['recycle', 11, 'Industrial cleanup.', 'cleanup'],
  ['port', 18, 'Waterfront trade and jobs.', 'trade'],
  ['hotel', 16, 'Tourism from appeal and safety.', 'tourism'],
  ['lab', 20, 'Research capacity and policy discount.', 'research'],
  ['police', 10, 'Safety coverage in radius 2.', 'safety'],
  ['market', 11, 'Food-to-commerce exchange.', 'commerce'],
  ['library', 14, 'Education plus appeal.', 'education'],
  ['stadium', 22, 'Tourism requiring safety.', 'tourism'],
  ['tower', 19, 'Dense capacity after permits.', 'housing'],
  ['mine', 13, 'Clay/ridge jobs with pollution.', 'industry'],
  ['dam', 20, 'Water power and flood safety.', 'power'],
  ['shelter', 9, 'Storm coverage in radius 3.', 'safety'],
];
export const BUILDINGS = defs.map(([kind, cost, effect, role]) => ({
  kind,
  cost,
  effect,
  role,
})) as Building[];
export const RESEARCH = [
  'Solar rebates',
  'Clean filters',
  'Dense permits',
  'Clinic network',
  'Wind atlas',
  'Visitor bureau',
  'Fire code',
  'Water reuse',
  'Smart streets',
  'Crop science',
  'Resilience fund',
  'Civic dividend',
];
const names = ['Harbor', 'Orchard', 'Foundry', 'Windward', 'Festival', 'Floodplain'],
  briefs = [
    'Move trade through a healthy harbor.',
    'Export food without starving homes.',
    'Create jobs while cleaning industry.',
    'Meet renewable generation demand.',
    'Build a safe, appealing visitor city.',
    'Survive high-water seasons.',
  ];
const terrainName = [
  'deep quay',
  'alluvial flats',
  'clay basin',
  'ridge coast',
  'sunset promenade',
  'tidal marsh',
];
const terrainFor = (family: number, tier: number): Terrain[] =>
  Array.from({ length: 36 }, (_, i) => {
    const x = i % 6,
      y = (i / 6) | 0,
      edge = x === 0 || x === 5 || y === 0 || y === 5,
      shift = (i * tier + x * 3 + y) % 7;
    let terrain: Terrain;
    if (family === 0)
      terrain =
        edge && (x + y + tier) % 2 === 0
          ? 'water'
          : x === 0
            ? 'coast'
            : shift === 0
              ? 'marsh'
              : 'land';
    else if (family === 1) terrain = y > 2 || shift === 0 ? 'marsh' : 'land';
    else if (family === 2)
      terrain = (x + y + tier) % 3 === 0 ? 'clay' : shift === 0 ? 'ridge' : 'land';
    else if (family === 3) terrain = y < 2 || shift === 0 ? 'ridge' : edge ? 'coast' : 'land';
    else if (family === 4) terrain = edge || shift === 0 ? 'coast' : 'land';
    else terrain = y > 2 || x === 0 || shift === 0 ? 'marsh' : 'land';
    const marker: Terrain[] = ['clay', 'ridge', 'coast', 'marsh', 'water', 'land'];
    if (i === tier - 1)
      terrain = terrain === marker[family] ? marker[(family + 1) % 6] : marker[family];
    if (i < 24 && (i * 3 + tier * 5 + family) % 11 === 0)
      terrain = terrain === 'land' ? 'ridge' : 'land';
    return terrain;
  }) as Terrain[];
export const SCENARIOS = Array.from({ length: 36 }, (_, id) => {
  const tier = ((id / 6) | 0) + 1,
    family = id % 6;
  return {
    id,
    name: `${names[family]} Charter ${tier}`,
    family,
    tier,
    terrain: `${terrainName[family]} / tier ${tier}`,
    terrainCells: terrainFor(family, tier),
    entrance: 29 + tier,
    days: 5 + tier * 2,
    goal: 6 + tier * 2,
    brief: briefs[family],
  };
});
const D = (k: Kind) => BUILDINGS.find((b) => b.kind === k)!;
const note = (c: City, s: string) => [s, ...c.log].slice(0, 12);
const xy = (i: number) => [i % 6, (i / 6) | 0] as const;
const adj = (i: number) => {
  const [x, y] = xy(i);
  return [i - 1, i + 1, i - 6, i + 6].filter(
    (j) => j >= 0 && j < 36 && Math.abs(xy(j)[0] - x) + Math.abs(xy(j)[1] - y) === 1,
  );
};
const dist = (a: number, b: number) =>
  Math.abs(xy(a)[0] - xy(b)[0]) + Math.abs(xy(a)[1] - xy(b)[1]);
const allowed = (t: Terrain, k: Kind) =>
  k === 'road' ||
  k === 'park' ||
  k === 'clinic' ||
  k === 'school' ||
  k === 'fire' ||
  k === 'water' ||
  k === 'recycle' ||
  k === 'police' ||
  k === 'market' ||
  k === 'library' ||
  k === 'stadium' ||
  k === 'shelter' ||
  k === 'home' ||
  k === 'shop' ||
  k === 'lab' ||
  (k === 'farm' && (t === 'land' || t === 'marsh')) ||
  (k === 'wind' && (t === 'ridge' || t === 'coast')) ||
  (k === 'port' && (t === 'water' || t === 'coast')) ||
  (k === 'mine' && (t === 'clay' || t === 'ridge')) ||
  (k === 'dam' && (t === 'water' || t === 'marsh')) ||
  (k === 'solar' && t !== 'water') ||
  (k === 'factory' && t !== 'water') ||
  (k === 'hotel' && t !== 'water') ||
  (k === 'tower' && t === 'land');
export function connected(c: City) {
  const start = SCENARIOS[c.scenario].entrance,
    seen = new Set<number>();
  if (c.cells[start]?.kind !== 'road') return seen;
  const q = [start];
  seen.add(start);
  while (q.length) {
    const i = q.shift()!;
    for (const j of adj(i))
      if (!seen.has(j) && c.cells[j].kind === 'road') {
        seen.add(j);
        q.push(j);
      }
  }
  return seen;
}

export function buildCityTopology(c: City): TopologyGraph {
  const entrance = SCENARIOS[c.scenario].entrance;
  const nodes = new Map<string, TopologyNode>();
  const adjacency = new Map<string, string[]>();
  const edges: TopologyEdge[] = [];
  const terminalNodeIds: string[] = [];

  for (let i = 0; i < 36; i++) {
    const cell = c.cells[i];
    const cellKind = cell?.kind;
    const id = String(i);
    const isBuilding = !!cellKind && cellKind !== 'road';
    if (isBuilding) terminalNodeIds.push(id);

    nodes.set(id, {
      id,
      kind: i === entrance ? 'ENTRANCE' : cellKind === 'road' ? 'CORRIDOR' : isBuilding ? 'TERMINAL' : 'CONDUIT',
      depth: dist(i, entrance),
      terminal: isBuilding,
      properties: {
        index: i,
        terrain: cell?.terrain ?? 'land',
        building: cellKind ?? null,
      },
    });

    const neighbors: string[] = [];
    if (cellKind === 'road') {
      for (const j of adj(i)) {
        const neighborKind = c.cells[j]?.kind;
        if (neighborKind) {
          const toId = String(j);
          neighbors.push(toId);
          edges.push({
            fromNodeId: id,
            toNodeId: toId,
            bidirectional: neighborKind === 'road',
            traversalCost: 1,
            isBreached: false,
          });
        }
      }
    }
    adjacency.set(id, neighbors);
  }

  const fallbackTerminal = terminalNodeIds[0] ?? String(entrance);
  return {
    nodes,
    adjacency,
    edges,
    directed: true,
    entryNodeId: String(entrance),
    terminalNodeId: fallbackTerminal,
    terminalNodeIds: terminalNodeIds.length > 0 ? terminalNodeIds : [fallbackTerminal],
  };
}

export function roadPath(c: City, targetIndex: number) {
  const graph = buildCityTopology(c);
  return findShortestPath(graph, graph.entryNodeId, String(targetIndex));
}

export function isCityNetworkSolvable(c: City): boolean {
  const graph = buildCityTopology(c);
  if (c.cells[SCENARIOS[c.scenario].entrance]?.kind !== 'road') return false;
  return isGraphSolvable(graph);
}

export function validateCityTopology(c: City, requirePathToTerminal = false): ValidationReport {
  return validateTopologyInvariants(buildCityTopology(c), { requirePathToTerminal });
}
const active = (c: City, k: Kind) => {
  const net = connected(c);
  return c.cells.reduce(
    (a, x, i) => a + (x.kind === k && adj(i).some((j) => net.has(j)) ? 1 : 0),
    0,
  );
};
const cover = (c: City, k: Kind, r: number) => {
  const net = connected(c),
    sources = c.cells.flatMap((x, i) =>
      x.kind === k && adj(i).some((j) => net.has(j)) ? [i] : [],
    );
  return c.cells.reduce(
    (a, x, i) => a + (x.kind === 'home' && sources.some((s) => dist(i, s) <= r) ? 4 : 0),
    0,
  );
};
export function fresh(scenario = 0, mode: Mode = 'campaign'): City {
  const s = SCENARIOS[scenario];
  return {
    scenario,
    cells: s.terrainCells.map((terrain) => ({ terrain })),
    cash: 170 + s.tier * 8,
    month: 0,
    research: [],
    status: 'active',
    tax: 10,
    log: ['Build from the marked entrance road; connect utilities before growth.'],
    population: 0,
    happiness: 50,
    mode,
    seed: scenario === 0 ? 1 : scenario,
  };
}
export function stats(c: City) {
  const r = (i: number) => c.research.includes(i),
    home = active(c, 'home') * 4 + active(c, 'tower') * 10,
    water = cover(c, 'water', r(7) ? 4 : 3) + (r(7) ? active(c, 'water') * 2 : 0),
    power =
      active(c, 'solar') * 10 * (r(0) ? 1.25 : 1) +
      active(c, 'wind') * 8 * (r(4) ? 1.3 : 1) +
      active(c, 'dam') * 16,
    food = active(c, 'farm') * 8 * (r(9) ? 1.4 : 1),
    health = cover(c, 'clinic', r(3) ? 3 : 2) + (r(3) ? active(c, 'clinic') * 2 : 0),
    education = active(c, 'school') * 12 + active(c, 'library') * 10,
    safety =
      cover(c, 'fire', r(6) ? 5 : 4) +
      cover(c, 'police', 4) +
      cover(c, 'shelter', 4) +
      active(c, 'dam') * 8 +
      (r(6) ? active(c, 'fire') * 2 : 0) +
      (r(10) ? active(c, 'shelter') * 2 + active(c, 'dam') * 4 : 0),
    pollution = Math.max(
      0,
      active(c, 'factory') * 4 +
        active(c, 'mine') * 3 -
        active(c, 'park') * 2 -
        active(c, 'recycle') * 4 -
        (r(1) ? 3 : 0),
    ),
    appeal = active(c, 'park') * 3 + active(c, 'library') + Math.max(0, 8 - pollution),
    served = home > 0 && water >= home && power >= home && food >= home && connected(c).size >= 3,
    pop = Math.min(home, c.population ?? 0),
    commerce = active(c, 'shop') * 6 * (education >= pop ? 1.25 : 1) + active(c, 'market') * 5,
    jobs = active(c, 'factory') * 11 + active(c, 'mine') * 8 + active(c, 'port') * 8 + commerce,
    tourism =
      (active(c, 'hotel') * 6 + active(c, 'stadium') * 12) *
      (appeal >= 6 && safety >= pop * 0.6 ? 1 : 0.35) *
      (r(5) ? 1.5 : 1),
    income = Math.floor(
      (pop * c.tax * 0.16 + commerce + jobs * 0.22 + tourism + active(c, 'port') * 5) *
        (Math.max(20, c.happiness ?? 50) / 100) *
        (r(11) ? 1.12 : 1) *
        (r(8) ? 1.08 : 1),
    ),
    upkeep = c.cells.filter((x) => x.kind && x.kind !== 'road').length;
  return {
    homes: home,
    res: pop,
    water,
    power,
    food,
    health,
    education,
    safety,
    pollution,
    poll: pollution,
    appeal,
    commerce,
    jobs,
    tourism,
    income,
    upkeep,
    connected: connected(c).size,
    served,
    service: health + education,
    score: Math.floor(pop + jobs + appeal + tourism - pollution),
  };
}
export function synergyAt(c: City, index: number, kind: Kind): { bonus: number; label: string } {
  const neighbors = adj(index)
    .map((j) => c.cells[j]?.kind)
    .filter((k): k is Kind => !!k);
  if (kind === 'road') {
    const roadNeighbors = neighbors.filter((k) => k === 'road').length;
    return roadNeighbors >= 2 ? { bonus: 1, label: 'Junction' } : { bonus: 0, label: '' };
  }
  const pairs: Partial<Record<Kind, [Kind[], number, string]>> = {
    home: [['park', 'shop', 'market', 'school', 'library', 'clinic'], 2, 'Neighborhood'],
    tower: [['park', 'shop', 'market', 'school', 'library', 'clinic'], 3, 'Metro Core'],
    shop: [['home', 'tower', 'port', 'hotel'], 3, 'Commerce Link'],
    market: [['home', 'tower', 'farm', 'port'], 3, 'Market Square'],
    farm: [['water', 'dam', 'market'], 2, 'Irrigated Yield'],
    solar: [['lab', 'dam', 'factory'], 3, 'Grid Boost'],
    wind: [['lab', 'dam', 'factory'], 3, 'Coastal Grid'],
    hotel: [['park', 'port', 'library', 'stadium'], 4, 'Scenic Appeal'],
    stadium: [['park', 'hotel', 'police', 'fire'], 4, 'Festival Hub'],
    recycle: [['factory', 'mine'], 3, 'Clean Loop'],
    park: [['home', 'tower', 'hotel', 'library'], 2, 'Civic Green'],
    clinic: [['home', 'tower', 'school'], 2, 'Care Reach'],
    fire: [['home', 'tower', 'factory', 'hotel'], 2, 'Safety Net'],
  };
  const rule = pairs[kind];
  if (!rule) return { bonus: 0, label: '' };
  const matches = neighbors.filter((k) => rule[0].includes(k)).length;
  return matches > 0 ? { bonus: rule[1] * matches, label: rule[2] } : { bonus: 0, label: '' };
}
export function validParcels(c: City, kind: Kind): number[] {
  if (c.status !== 'active' || c.cash < D(kind).cost) return [];
  if (kind === 'tower' && !c.research.includes(2)) return [];
  const net = connected(c);
  const entrance = SCENARIOS[c.scenario].entrance;
  const out: number[] = [];
  for (let i = 0; i < 36; i++) {
    const cell = c.cells[i];
    if (!cell || cell.kind || !allowed(cell.terrain ?? 'land', kind)) continue;
    if (kind === 'road') {
      if (i === entrance || adj(i).some((j) => net.has(j))) out.push(i);
    } else if (adj(i).some((j) => net.has(j))) {
      out.push(i);
    }
  }
  return out;
}
export function build(c: City, index: number, kind: Kind) {
  const cell = c.cells[index];
  if (
    c.status !== 'active' ||
    !cell ||
    cell.kind ||
    c.cash < D(kind).cost ||
    !allowed(cell.terrain ?? 'land', kind)
  )
    return c;
  if (kind === 'tower' && !c.research.includes(2))
    return { ...c, log: note(c, 'Dense permits are required for towers.') };
  if (kind !== 'road' && !adj(index).some((i) => connected(c).has(i)))
    return { ...c, log: note(c, 'This parcel needs an entrance-connected road.') };
  if (
    kind === 'road' &&
    index !== SCENARIOS[c.scenario].entrance &&
    !adj(index).some((i) => connected(c).has(i))
  )
    return { ...c, log: note(c, 'Roads must extend from the entrance.') };
  const syn = synergyAt(c, index, kind);
  const nextCombo = syn.bonus > 0 ? Math.min(8, (c.combo ?? 0) + 1) : kind === 'road' ? (c.combo ?? 0) : 0;
  const synergyCash = syn.bonus > 0 ? syn.bonus + Math.max(0, nextCombo - 1) : 0;
  const synText = syn.bonus > 0 ? ` · ${syn.label} +¤${synergyCash}` : '';
  return {
    ...c,
    cash: c.cash - D(kind).cost + synergyCash,
    combo: nextCombo,
    lastSynergy: syn.bonus > 0 ? `${syn.label} ×${nextCombo} (+¤${synergyCash})` : undefined,
    cells: c.cells.map((v, i) => (i === index ? { ...v, kind } : v)),
    log: note(c, `${kind} built${synText}: ${D(kind).effect}`),
  };
}
export function demolish(c: City, index: number) {
  const k = c.cells[index]?.kind;
  return !k
    ? c
    : {
        ...c,
        cash: c.cash + Math.floor(D(k).cost * 0.35),
        cells: c.cells.map((v, i) => (i === index ? { terrain: v.terrain } : v)),
        log: note(c, `${k} removed; partial materials recovered.`),
      };
}
export const researchCost = (c: City, i: number) =>
  Math.max(8, 18 + ((i / 3) | 0) * 3 - active(c, 'lab') * 3);
export function research(c: City, i: number) {
  const labs = active(c, 'lab'),
    price = researchCost(c, i);
  return c.status !== 'active' ||
    i < 0 ||
    i >= 12 ||
    c.research.includes(i) ||
    c.cash < price ||
    labs === 0
    ? c
    : {
        ...c,
        cash: c.cash - price,
        research: [...c.research, i],
        log: note(c, `Policy adopted: ${RESEARCH[i]}.`),
      };
}
export const setTax = (c: City, t: number) => ({
  ...c,
  tax: Math.max(6, Math.min(16, Math.round(t))),
});
export function advance(c: City): City {
  if (c.status !== 'active') return c;
  const s = stats(c),
    sc = SCENARIOS[c.scenario],
    baseHappy =
      82 -
      c.tax * 2 -
      s.pollution * 2 +
      (s.health >= s.res * 0.8 ? 8 : 0) +
      (s.safety >= s.res * 0.6 ? 7 : 0) +
      Math.min(10, s.appeal),
    happiness = Math.max(0, Math.min(100, baseHappy)),
    capacity = s.homes,
    growth = s.served ? Math.max(-3, Math.min(6, Math.floor((happiness - 42) / 10))) : -4,
    pop = Math.max(0, Math.min(capacity, (c.population ?? 0) + growth)),
    storm =
      sc.family === 5 && c.month > 0 && c.month % 6 === 5 && s.safety < Math.max(4, s.res * 0.8),
    stormDamage = storm ? Math.max(8, Math.ceil(Math.max(4, s.res * 0.8) - s.safety) * 3) : 0,
    stormEvacuation = storm ? Math.max(1, Math.ceil(Math.max(4, s.res * 0.8) - s.safety) / 3) : 0,
    delta =
      s.income -
      s.upkeep -
      (s.served ? 0 : 10) -
      (s.pollution > 12 ? s.pollution - 12 : 0) -
      stormDamage,
    cash = c.cash + delta,
    next = {
      ...c,
      cash,
      month: c.month + 1,
      population: Math.max(0, pop - stormEvacuation),
      happiness,
      combo: 0,
      lastSynergy: undefined as string | undefined,
      disaster: undefined as string | undefined,
    },
    met = objectiveStatus(next).every((x) => x.met),
    won = c.mode !== 'sandbox' && met,
    lost = cash < 0 || (next.population === 0 && c.month > 5) || (!s.served && c.month >= 4),
    status: City['status'] = won ? 'won' : lost ? 'lost' : 'active';
  return {
    ...next,
    status,
    disaster: storm ? `High water: -${stormDamage} cash, ${stormEvacuation} evacuated.` : undefined,
    log: note(
      c,
      `Month ${c.month + 1}: ${delta >= 0 ? '+' : ''}${delta}; happiness ${happiness}.${storm ? ' Flood response required.' : ''}`,
    ),
  };
}
export function objectiveStatus(c: City) {
  const s = stats(c),
    q = SCENARIOS[c.scenario],
    // A charter never clears on a single four-resident home.  Later charters
    // demand the full connected housing capacity the route has earned.
    population = Math.max(5, Math.min(s.homes, 4 + q.tier)),
    family = [
      ['Trade', s.commerce + s.tourism, q.goal],
      ['Food reserve', s.food - s.res, q.goal],
      ['Jobs', s.jobs, q.goal * 2],
      ['Pollution ceiling', Math.max(4, 12 - q.tier) - s.pollution, 0],
      ['Renewables', s.power, q.goal * 2],
      ['Renewable sites', active(c, 'wind') + active(c, 'solar'), 2],
      ['Tourism', s.tourism, q.goal],
      ['Appeal', s.appeal, q.goal / 2],
      ['Safety', s.safety, s.res * 0.6],
      ['Flood safety', s.safety, q.goal],
      ['Flood works', active(c, 'shelter') + active(c, 'dam'), 1],
    ] as const;
  const common = [
    { label: 'Charter days', current: c.month, target: q.days, met: c.month >= q.days },
    { label: 'Connected utilities', current: s.served ? 1 : 0, target: 1, met: s.served },
    {
      label: 'Population',
      current: c.population ?? 0,
      target: population,
      met: (c.population ?? 0) >= population,
    },
  ];
  const groups = [[0], [1], [2, 3], [4, 5], [6, 7, 8], [9, 10]][q.family];
  return [
    ...common,
    ...groups.map((i) => ({
      label: family[i][0],
      current: family[i][1],
      target: family[i][2],
      met: family[i][1] >= family[i][2],
    })),
  ];
}
export function nearMissSummary(c: City): string {
  if (c.cash < 0) return `Treasury fell ¤${Math.abs(Math.floor(c.cash))} short!`;
  const unmet = objectiveStatus(c).filter((o) => !o.met);
  if (unmet.length === 1) {
    const o = unmet[0];
    const diff = Math.max(1, Math.ceil(o.target - o.current));
    return `Just ${diff} ${o.label.toLowerCase()} short of charter!`;
  }
  if (!stats(c).served) return 'Homes needed connected power, water & food before Month 4.';
  return `${unmet.length} charter targets remained.`;
}
export function validCity(v: unknown): v is City {
  if (!v || typeof v !== 'object') return false;
  const c = v as City,
    s =
      Number.isInteger(c.scenario) && c.scenario >= 0 && c.scenario < 36
        ? SCENARIOS[c.scenario]
        : undefined,
    finite = (n: unknown, min: number, max: number) =>
      typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
  return (
    !!s &&
    Array.isArray(c.cells) &&
    c.cells.length === 36 &&
    c.cells.every(
      (x, i) =>
        !!x &&
        typeof x === 'object' &&
        x.terrain === s.terrainCells[i] &&
        (!x.kind || BUILDINGS.some((b) => b.kind === x.kind)),
    ) &&
    finite(c.cash, -100000, 1000000) &&
    Number.isInteger(c.month) &&
    c.month >= 0 &&
    c.month <= 100000 &&
    Array.isArray(c.research) &&
    new Set(c.research).size === c.research.length &&
    c.research.every((i) => Number.isInteger(i) && i >= 0 && i < 12) &&
    ['active', 'won', 'lost'].includes(c.status) &&
    Number.isInteger(c.tax) &&
    c.tax >= 6 &&
    c.tax <= 16 &&
    Array.isArray(c.log) &&
    c.log.length <= 12 &&
    c.log.every((x) => typeof x === 'string' && x.length <= 240) &&
    finite(c.population ?? 0, 0, 10000) &&
    finite(c.happiness ?? 50, 0, 100) &&
    ['campaign', 'sandbox', 'daily', undefined].includes(c.mode) &&
    finite(c.seed ?? 0, 0, 0x7fffffff)
  );
}
export type Action = {
  type: 'build' | 'advance' | 'research' | 'tax' | 'demolish';
  index?: number;
  kind?: Kind;
  value?: number;
};
export function act(c: City, a: Action) {
  return a.type === 'build'
    ? build(c, a.index!, a.kind!)
    : a.type === 'advance'
      ? advance(c)
      : a.type === 'research'
        ? research(c, a.index!)
        : a.type === 'tax'
          ? setTax(c, a.value!)
          : demolish(c, a.index!);
}
/** Deterministic, public-action-only charter route for tests and browser replay. */
export function policyRoute(scenario: number) {
  let c = setTax(fresh(scenario), 9),
    actions: Action[] = [{ type: 'tax', value: 9 }];
  const add = (a: Action) => {
    const n = act(c, a),
      ok =
        a.type === 'build'
          ? !c.cells[a.index!]?.kind && n.cells[a.index!]?.kind === a.kind
          : a.type === 'research'
            ? !c.research.includes(a.index!) && n.research.includes(a.index!)
            : a.type === 'advance'
              ? n.month === c.month + 1
              : n !== c;
    if (ok) {
      c = n;
      actions.push(a);
      return true;
    }
    return false;
  };
  const freeFronts = (x: City) => {
    const net = connected(x);
    return x.cells.reduce(
      (n, cell, i) => n + (!cell.kind && adj(i).some((j) => net.has(j)) ? 1 : 0),
      0,
    );
  };
  const road = (toward?: Kind) => {
    const net = connected(c);
    const frontier: number[] = [];
    for (let i = 0; i < 36; i++)
      if (
        !c.cells[i].kind &&
        (i === SCENARIOS[scenario].entrance || adj(i).some((j) => net.has(j)))
      )
        frontier.push(i);
    const targets: number[] = [];
    for (let i = 0; i < 36; i++)
      if (!c.cells[i].kind && (!toward || allowed(c.cells[i].terrain ?? 'land', toward)))
        targets.push(i);
    const score = (i: number) => targets.reduce((best, t) => Math.min(best, dist(i, t)), 99);
    frontier.sort((a, b) => score(a) - score(b));
    for (const i of frontier) if (add({ type: 'build', index: i, kind: 'road' })) return true;
    return false;
  };
  const benefit = (x: City, k: Kind) => {
    const s = stats(x);
    return k === 'water'
      ? s.water
      : k === 'clinic'
        ? s.health
        : k === 'fire' || k === 'police' || k === 'shelter' || k === 'dam'
          ? s.safety
          : k === 'hotel' || k === 'stadium' || k === 'park'
            ? s.tourism + s.appeal
            : k === 'port' || k === 'shop' || k === 'market'
              ? s.commerce + s.jobs
              : k === 'farm'
                ? s.food
                : k === 'solar' || k === 'wind'
                  ? s.power
                  : k === 'factory' || k === 'mine'
                    ? s.jobs - s.pollution
                    : 0;
  };
  const place = (kind: Kind) => {
    if (c.cash < D(kind).cost) return false;
    for (let tries = 0; tries < 40; tries++) {
      // Expand while a frontage still exists; otherwise a row of buildings can
      // seal the network before the next utility has a legal parcel.
      if (freeFronts(c) <= 1 && c.cash >= D(kind).cost + 2) road(kind);
      const options: number[] = [];
      for (let i = 0; i < 36; i++) {
        const n = build(c, i, kind);
        if (!c.cells[i].kind && n.cells[i]?.kind === kind) options.push(i);
      }
      options.sort(
        (a, b) =>
          benefit(build(c, b, kind), kind) - benefit(build(c, a, kind), kind) ||
          freeFronts(build(c, b, kind)) - freeFronts(build(c, a, kind)) ||
          a - b,
      );
      for (const i of options) if (add({ type: 'build', index: i, kind })) return true;
      if (c.cash < D(kind).cost + 2 || !road(kind)) return false;
    }
    return false;
  };
  // Three sparse spines leave every intervening column as legal serviced frontage.
  // Each charter enters through its own inlet before joining this planned network.
  for (let i = SCENARIOS[scenario].entrance; i >= 30; i--)
    add({ type: 'build', index: i, kind: 'road' });
  for (const i of [24, 18, 12, 6, 7, 8, 14, 20, 26]) add({ type: 'build', index: i, kind: 'road' });
  // Establish nearby water and fire cover while the central frontage is open.
  for (const k of ['home', 'home', 'water', 'fire', 'solar', 'farm', 'shop'] as Kind[]) place(k);
  const f = SCENARIOS[scenario].family,
    t = SCENARIOS[scenario].tier;
  const extras: Kind[][] = [
    ['port', 'hotel', 'park', 'stadium', 'police'],
    ['farm', 'farm', 'market', 'farm', 'water'],
    ['factory', 'factory', 'mine', 'recycle', 'park'],
    ['wind', 'wind', 'solar', 'solar', 'dam'],
    ['park', 'hotel', 'stadium', 'fire', 'police'],
    ['shelter', 'fire', 'police', 'dam', 'shelter'],
  ];
  const queue: Kind[] = [
    'lab',
    ...extras[f],
    ...Array.from({ length: t - 1 }, (_, i) => extras[f][i % extras[f].length]),
  ];
  let next = 0,
    researched = false;
  for (let day = 0; day < 60 && c.status === 'active'; day++) {
    // Build a modest operating reserve first.  Projects are never financed by
    // a negative month; growth and commerce must pay for the next parcel.
    const upcoming = next < queue.length ? D(queue[next]).cost : 0;
    if (next < queue.length && c.month >= 3 && c.cash >= upcoming + 25 && place(queue[next])) {
      next++;
      continue;
    }
    if (
      !researched &&
      c.month >= 3 &&
      c.cash >= 40 &&
      c.cells.some((x) => x.kind === 'lab') &&
      add({ type: 'research', index: f === 3 ? 4 : f === 2 ? 1 : f === 1 ? 9 : 0 })
    ) {
      researched = true;
      continue;
    }
    c = advance(c);
    actions.push({ type: 'advance' });
  }
  return actions;
}
export function runPolicy(scenario: number) {
  let c = fresh(scenario);
  for (const a of policyRoute(scenario)) c = act(c, a);
  return c;
}
/** Returns the next public action in the scenario's deterministic legal route. */
export function planAction(c: City) {
  for (const a of policyRoute(c.scenario)) {
    const n = act(c, a);
    const changes =
      a.type === 'build'
        ? !c.cells[a.index!]?.kind && n.cells[a.index!]?.kind === a.kind
        : a.type === 'research'
          ? !c.research.includes(a.index!) && n.research.includes(a.index!)
          : a.type === 'advance'
            ? n.month === c.month + 1
            : a.type === 'tax'
              ? n.tax !== c.tax
              : n !== c;
    if (changes) return a;
  }
  return { type: 'advance' } as Action;
}
