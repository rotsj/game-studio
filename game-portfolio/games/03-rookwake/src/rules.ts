export type Pos = { x: number; y: number };
export type Objective = 'rescue' | 'relay' | 'cache';
export type Mission = {
  name: string;
  district: string;
  walls: Pos[];
  lanterns: Pos[];
  relays: Pos[];
  exit: Pos;
  door?: Pos;
  switch?: Pos;
  flood: Pos[];
  objective: Objective;
  limit: number;
};
export const same = (a: Pos, b: Pos) => a.x === b.x && a.y === b.y;
export const exits: Pos[] = [
  { x: 0, y: 0 },
  { x: 4, y: 0 },
];
const templates: Pos[][] = [
  [],
  [
    { x: 2, y: 2 },
    { x: 2, y: 4 },
  ],
  [
    { x: 1, y: 2 },
    { x: 3, y: 3 },
  ],
  [
    { x: 1, y: 1 },
    { x: 3, y: 1 },
    { x: 2, y: 4 },
  ],
  [
    { x: 0, y: 3 },
    { x: 2, y: 2 },
    { x: 4, y: 3 },
  ],
  [
    { x: 1, y: 4 },
    { x: 3, y: 4 },
    { x: 2, y: 1 },
  ],
];
const districts = ['Cobalt Quay', 'Signal Heights', 'Redwater Works'],
  titles = [
    'First signal',
    'Tide relay',
    'Locked cargo',
    'Rook’s gambit',
    'Hot wire',
    'Harbor vault',
    'Glass bridge',
    'Low battery',
    'Breach team',
    'Flood mark',
  ];
const candidates: Pos[] = [
  { x: 0, y: 4 },
  { x: 4, y: 4 },
  { x: 0, y: 2 },
  { x: 4, y: 2 },
  { x: 1, y: 3 },
  { x: 3, y: 3 },
  { x: 2, y: 2 },
  { x: 0, y: 1 },
  { x: 4, y: 1 },
  { x: 1, y: 4 },
  { x: 3, y: 4 },
  { x: 1, y: 1 },
  { x: 3, y: 1 },
];
export const missions: Mission[] = Array.from({ length: 30 }, (_, i) => {
  const chapter = Math.floor(i / 10),
    variant = i % 10,
    objective = (['rescue', 'relay', 'cache'] as Objective[])[variant % 3],
    walls = templates[(i + chapter * 2) % 6];
  const door = objective === 'cache' ? { x: 2, y: 3 } : undefined,
    switchPos = door ? { x: i % 2 ? 0 : 4, y: 5 } : undefined;
  const available = Array.from(
    { length: candidates.length },
    (_, j) => candidates[(j + i * 5) % candidates.length],
  ).filter((p) => !walls.some((w) => same(w, p)) && (!door || !same(door, p)));
  const lanterns =
      objective === 'relay'
        ? []
        : available.slice(0, objective === 'cache' ? 1 : chapter === 0 ? 2 : 3),
    relays = objective === 'relay' ? available.slice(0, 3) : [];
  return {
    name: titles[variant] + (chapter ? ' ' + String.fromCharCode(65 + chapter) : ''),
    district: districts[chapter],
    walls,
    lanterns,
    relays,
    exit: exits[(i + chapter) % 2],
    door,
    switch: switchPos,
    flood:
      chapter === 2
        ? Array.from({ length: 3 }, (_, j) => ({
            x: i % 2 ? j + 1 : (i + j) % 5,
            y: 2 + (i % 3),
          })).filter((p) => !walls.some((w) => same(w, p)))
        : [],
    objective,
    limit:
      objective === 'rescue'
        ? 30 + chapter * 4
        : objective === 'cache'
          ? 27 + chapter * 3
          : 22 + chapter * 3,
  };
});
export const names = missions.map((m) => m.name);
export type State = {
  version: 4;
  mission: number;
  rook: Pos;
  lanterns: Pos[];
  carrying: boolean;
  rescued: number;
  relayIndex: number;
  health: number;
  turn: number;
  flares: number;
  status: 'play' | 'win' | 'loss';
  doorOpen: boolean;
  loadout: 'flare' | 'scout';
};
export const missionFor = (m: number) => missions[Math.max(0, Math.min(missions.length - 1, m))],
  walls = (m: number) => missionFor(m).walls,
  limit = (m: number) => missionFor(m).limit;
export function briefing(m: number) {
  const p = missionFor(m),
    dock = p.exit.x === 0 ? 'left' : 'right';
  return p.objective === 'relay'
    ? `Activate relays 1 → 2 → 3, then reach the ${dock} exit.`
    : p.objective === 'cache'
      ? `Open the red lock at the yellow switch. Carry the heavy crate to the ${dock} exit; cargo limits moves to one square.`
      : `Rescue all ${p.lanterns.length} lanterns through either top exit. Carry one at a time.`;
}
export function start(mission = 0, loadout: State['loadout'] = 'flare'): State {
  const p = missionFor(mission);
  return {
    version: 4,
    mission,
    rook: { x: 2, y: 5 },
    lanterns: p.lanterns.map((x) => ({ ...x })),
    carrying: false,
    rescued: 0,
    relayIndex: 0,
    health: 3,
    turn: 0,
    flares: loadout === 'flare' ? 2 : 1,
    status: 'play',
    doorOpen: false,
    loadout,
  };
}
export function threats(s: State): Pos[] {
  const p = missionFor(s.mission),
    district = Math.floor(s.mission / 10),
    row = ((s.turn + s.mission) % 5) + 1,
    out = [{ x: (s.turn * 2 + s.mission) % 5, y: row }];
  if (district === 1 && s.turn % 3 === 2) {
    for (let x = 0; x < 5; x++) if (x !== (s.turn + s.mission) % 5) out.push({ x, y: row });
  }
  if (district === 2) {
    out.push({ x: 4 - ((s.turn + s.mission) % 5), y: 6 - row });
    if (s.turn % 6 >= 3) out.push(...p.flood);
  }
  return out;
}
const blocked = (s: State, p: Pos) =>
  walls(s.mission).some((w) => same(w, p)) ||
  (!!missionFor(s.mission).door && !s.doorOpen && same(missionFor(s.mission).door!, p));
export const reach = (s: State) =>
  s.carrying && missionFor(s.mission).objective === 'cache' ? 1 : s.loadout === 'scout' ? 3 : 2;
export function legal(s: State, p: Pos) {
  if (
    !Number.isInteger(p.x) ||
    !Number.isInteger(p.y) ||
    p.x < 0 ||
    p.x > 4 ||
    p.y < 0 ||
    p.y > 5 ||
    same(s.rook, p)
  )
    return false;
  const dx = p.x - s.rook.x,
    dy = p.y - s.rook.y;
  if ((dx !== 0 && dy !== 0) || Math.abs(dx + dy) > reach(s)) return false;
  for (let n = 1; n <= Math.abs(dx + dy); n++)
    if (blocked(s, { x: s.rook.x + Math.sign(dx) * n, y: s.rook.y + Math.sign(dy) * n }))
      return false;
  return true;
}
function resolve(s: State, p: Pos, shield = false): State {
  const m = missionFor(s.mission);
  let lanterns = [...s.lanterns],
    carrying = s.carrying,
    rescued = s.rescued,
    relayIndex = s.relayIndex,
    doorOpen = s.doorOpen;
  const index = lanterns.findIndex((l) => same(l, p));
  if (!carrying && index >= 0) {
    lanterns.splice(index, 1);
    carrying = true;
  }
  if (m.switch && same(m.switch, p)) doorOpen = true;
  if (
    carrying &&
    (m.objective === 'cache' ? doorOpen && same(m.exit, p) : exits.some((e) => same(e, p)))
  ) {
    carrying = false;
    rescued++;
  }
  if (m.objective === 'relay' && relayIndex < m.relays.length && same(m.relays[relayIndex], p))
    relayIndex++;
  const health = s.health - Number(!shield && threats(s).some((t) => same(t, p))),
    turn = s.turn + 1,
    won =
      m.objective === 'relay'
        ? relayIndex === m.relays.length && same(p, m.exit)
        : lanterns.length === 0 && !carrying;
  return {
    ...s,
    rook: p,
    lanterns,
    carrying,
    rescued,
    relayIndex,
    doorOpen,
    health,
    turn,
    flares: s.flares - Number(shield),
    status: health <= 0 ? 'loss' : won ? 'win' : turn >= limit(s.mission) ? 'loss' : 'play',
  };
}
export const move = (s: State, p: Pos) => (s.status !== 'play' || !legal(s, p) ? s : resolve(s, p)),
  endTurn = (s: State) => (s.status === 'play' ? resolve(s, s.rook) : s),
  flare = (s: State) => (s.status === 'play' && s.flares > 0 ? resolve(s, s.rook, true) : s);
export function medal(s: State) {
  return s.status !== 'win'
    ? 0
    : s.health === 3 && s.turn <= limit(s.mission) - 6 && (s.loadout === 'scout' || s.flares > 0)
      ? 3
      : s.health >= 2
        ? 2
        : 1;
}
export function validState(v: unknown): v is State {
  if (!v || typeof v !== 'object') return false;
  const s = v as State,
    pos = (p: Pos) =>
      !!p &&
      Number.isInteger(p.x) &&
      Number.isInteger(p.y) &&
      p.x >= 0 &&
      p.x < 5 &&
      p.y >= 0 &&
      p.y < 6;
  if (
    s.version !== 4 ||
    !Number.isInteger(s.mission) ||
    s.mission < 0 ||
    s.mission >= missions.length
  )
    return false;
  const m = missionFor(s.mission);
  return (
    pos(s.rook) &&
    !walls(s.mission).some((w) => same(w, s.rook)) &&
    Array.isArray(s.lanterns) &&
    new Set(s.lanterns.map((p) => p.x + ',' + p.y)).size === s.lanterns.length &&
    s.lanterns.every((p) => pos(p) && m.lanterns.some((l) => same(l, p))) &&
    typeof s.carrying === 'boolean' &&
    s.rescued + s.lanterns.length + Number(s.carrying) === m.lanterns.length &&
    ['rescued', 'relayIndex', 'health', 'turn', 'flares'].every(
      (k) => Number.isInteger(s[k as keyof State]) && Number(s[k as keyof State]) >= 0,
    ) &&
    s.relayIndex <= m.relays.length &&
    s.health <= 3 &&
    s.turn <= limit(s.mission) &&
    s.flares <= 2 &&
    typeof s.doorOpen === 'boolean' &&
    ['flare', 'scout'].includes(s.loadout) &&
    ['play', 'win', 'loss'].includes(s.status) &&
    (s.status !== 'win' ||
      (s.health > 0 &&
        (m.objective === 'relay'
          ? s.relayIndex === m.relays.length && same(s.rook, m.exit)
          : s.rescued === m.lanterns.length)))
  );
}
