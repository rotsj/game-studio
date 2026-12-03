export type Pos = { x: number; y: number };
export type Modifier = 'calm' | 'rolling-squall' | 'crosswind';
export type Mission = {
  name: string;
  district: string;
  walls: Pos[];
  lanterns: Pos[];
  exit: Pos;
  limit: number;
  modifier: Modifier;
};
export type State = {
  version: 5;
  mission: number;
  rook: Pos;
  lanterns: Pos[];
  rescued: number;
  health: number;
  turn: number;
  status: 'play' | 'win' | 'loss';
  chain: number;
  bestChain: number;
  score: number;
  ward: number;
  bonusTurns: number;
  lastEvent: 'wake' | 'sail' | 'lantern' | 'ward' | 'hit' | 'win' | 'loss';
  lastGain: number;
};
export const same = (a: Pos, b: Pos) => a.x === b.x && a.y === b.y;
const p = (x: number, y: number): Pos => ({ x, y });
const chart = (
  name: string,
  district: string,
  walls: Pos[],
  lanterns: Pos[],
  exit: Pos,
  limit: number,
  modifier: Modifier,
): Mission => ({ name, district, walls, lanterns, exit, limit, modifier });
export const missions: Mission[] = [
  chart('First Light', 'Salt Quay', [], [p(2, 3), p(4, 3), p(4, 1)], p(4, 0), 6, 'calm'),
  chart(
    'Low Water',
    'Salt Quay',
    [p(1, 3), p(3, 4)],
    [p(2, 3), p(2, 1), p(4, 1)],
    p(4, 0),
    7,
    'calm',
  ),
  chart(
    'Breakwater',
    'Salt Quay',
    [p(2, 3), p(3, 3)],
    [p(0, 5), p(0, 2), p(4, 2), p(4, 0)],
    p(0, 0),
    10,
    'calm',
  ),
  chart(
    'Bell Line',
    'Salt Quay',
    [p(1, 2), p(3, 3)],
    [p(2, 4), p(4, 4), p(4, 2), p(2, 2)],
    p(0, 0),
    8,
    'calm',
  ),
  chart(
    'Harbour Teeth',
    'Salt Quay',
    [p(0, 4), p(2, 2), p(3, 1)],
    [p(4, 5), p(4, 3), p(1, 3), p(1, 0)],
    p(0, 0),
    9,
    'calm',
  ),
  chart(
    'Last Beacon',
    'Salt Quay',
    [p(1, 4), p(3, 2), p(1, 1)],
    [p(2, 3), p(4, 3), p(4, 1), p(2, 1)],
    p(0, 0),
    9,
    'calm',
  ),
  chart(
    'Whitecaps',
    'Gale Reach',
    [p(0, 4)],
    [p(2, 3), p(4, 3), p(4, 1), p(0, 1)],
    p(0, 0),
    7,
    'rolling-squall',
  ),
  chart(
    'Tide Stitch',
    'Gale Reach',
    [p(1, 5), p(3, 4)],
    [p(2, 4), p(4, 4), p(4, 2), p(1, 2)],
    p(0, 0),
    8,
    'rolling-squall',
  ),
  chart(
    'Mooring Run',
    'Gale Reach',
    [p(0, 4), p(3, 5), p(2, 2)],
    [p(4, 5), p(4, 3), p(1, 3), p(1, 1)],
    p(0, 0),
    8,
    'rolling-squall',
  ),
  chart(
    'Ripsaw',
    'Gale Reach',
    [p(1, 4), p(3, 3), p(2, 1)],
    [p(2, 4), p(4, 4), p(4, 2), p(0, 2)],
    p(0, 0),
    7,
    'rolling-squall',
  ),
  chart(
    'Undertow',
    'Gale Reach',
    [p(0, 4), p(1, 3), p(3, 5)],
    [p(2, 3), p(4, 3), p(4, 1), p(2, 1), p(0, 1)],
    p(0, 0),
    8,
    'rolling-squall',
  ),
  chart(
    'Squallglass',
    'Gale Reach',
    [p(0, 5), p(1, 4), p(3, 5), p(3, 1)],
    [p(2, 4), p(4, 4), p(4, 2), p(1, 2), p(1, 0)],
    p(0, 0),
    8,
    'rolling-squall',
  ),
  chart(
    'Windward',
    'Storm Shelf',
    [p(0, 4), p(2, 4), p(3, 2)],
    [p(4, 5), p(4, 3), p(1, 3), p(1, 1), p(3, 1)],
    p(4, 0),
    9,
    'crosswind',
  ),
  chart(
    'Cutter Wake',
    'Storm Shelf',
    [p(1, 5), p(3, 4), p(1, 2), p(3, 0)],
    [p(2, 4), p(4, 4), p(4, 2), p(2, 2), p(0, 2)],
    p(0, 0),
    8,
    'crosswind',
  ),
  chart(
    'Red Buoy',
    'Storm Shelf',
    [p(0, 5), p(1, 3), p(3, 3), p(4, 4)],
    [p(2, 3), p(4, 3), p(4, 1), p(1, 1), p(1, 0)],
    p(0, 0),
    8,
    'crosswind',
  ),
  chart(
    'Needle Current',
    'Storm Shelf',
    [p(0, 4), p(2, 4), p(3, 2), p(1, 0)],
    [p(4, 5), p(4, 3), p(2, 3), p(2, 1), p(0, 1)],
    p(0, 0),
    8,
    'crosswind',
  ),
  chart(
    'Sea Gate',
    'Storm Shelf',
    [p(1, 4), p(3, 4), p(1, 2), p(3, 2)],
    [p(0, 5), p(0, 3), p(2, 3), p(2, 1), p(4, 1)],
    p(4, 0),
    8,
    'crosswind',
  ),
  chart(
    'Rookwake',
    'Storm Shelf',
    [p(1, 5), p(3, 5), p(1, 3), p(3, 3), p(1, 1)],
    [p(2, 4), p(4, 4), p(4, 2), p(2, 2), p(0, 2), p(0, 4)],
    p(0, 0),
    10,
    'crosswind',
  ),
];
export const names = missions.map((m) => m.name);
export const missionFor = (m: number) => missions[Math.max(0, Math.min(missions.length - 1, m))];
export const limit = (m: number) => missionFor(m).limit;
export const walls = (m: number) => missionFor(m).walls;
export const exits = (m: number) => [missionFor(m).exit];
export const reach = () => 4;
export const route = (from: Pos, to: Pos): Pos[] => {
  const dx = Math.sign(to.x - from.x),
    dy = Math.sign(to.y - from.y),
    n = Math.abs(to.x - from.x) + Math.abs(to.y - from.y);
  return Array.from({ length: n }, (_, i) => p(from.x + dx * (i + 1), from.y + dy * (i + 1)));
};
export function legal(s: State, to: Pos) {
  const dx = to.x - s.rook.x,
    dy = to.y - s.rook.y;
  if (
    !Number.isInteger(to.x) ||
    !Number.isInteger(to.y) ||
    to.x < 0 ||
    to.x > 4 ||
    to.y < 0 ||
    to.y > 5 ||
    (!dx && !dy) ||
    (dx && dy) ||
    Math.abs(dx + dy) > 4
  )
    return false;
  return route(s.rook, to).every((q) => !walls(s.mission).some((w) => same(w, q)));
}
export function threats(s: State): Pos[] {
  const m = missionFor(s.mission),
    t = s.turn;
  if (m.modifier === 'calm')
    return s.mission === 0 ? [] : [p((t + s.mission) % 5, 1 + ((t * 2 + s.mission) % 5))];
  if (m.modifier === 'rolling-squall') {
    const y = 1 + ((t + s.mission) % 5);
    return [0, 1, 2, 3, 4].filter((x) => x !== (t * 2 + s.mission) % 5).map((x) => p(x, y));
  }
  const x = (t + s.mission * 2) % 5,
    y = 1 + ((t * 2 + s.mission) % 5);
  return [
    p(x, 0),
    p(x, 1),
    p(x, 2),
    p(x, 3),
    p(x, 4),
    p(x, 5),
    p(0, y),
    p(1, y),
    p(2, y),
    p(3, y),
    p(4, y),
  ].filter((q, i, a) => a.findIndex((z) => same(z, q)) === i);
}
export function start(mission = 0): State {
  const m = missionFor(mission);
  return {
    version: 5,
    mission,
    rook: p(2, 5),
    lanterns: m.lanterns.map((q) => ({ ...q })),
    rescued: 0,
    health: 3,
    turn: 0,
    status: 'play',
    chain: 0,
    bestChain: 0,
    score: 0,
    ward: 0,
    bonusTurns: 0,
    lastEvent: 'wake',
    lastGain: 0,
  };
}
function advance(s: State, to: Pos, waiting = false): State {
  const hit = threats(s).some((q) => same(q, to)),
    pickup = s.lanterns.findIndex((q) => same(q, to)),
    wardUsed = hit && s.ward > 0,
    chainBase = hit && !wardUsed ? 0 : s.chain,
    nextChain = pickup >= 0 ? Math.min(3, chainBase + 1) : 0,
    wardEarned = nextChain === 3 && chainBase < 3,
    gain = pickup >= 0 ? 100 * nextChain : 0,
    health = s.health - Number(hit && !wardUsed),
    lanterns = pickup < 0 ? s.lanterns : s.lanterns.filter((_, i) => i !== pickup),
    turn = s.turn + 1,
    bonusTurns = s.bonusTurns + Number(wardEarned),
    elapsed = Math.max(0, turn - bonusTurns),
    won = lanterns.length === 0 && same(to, missionFor(s.mission).exit),
    status = health <= 0 || (!won && elapsed >= limit(s.mission)) ? 'loss' : won ? 'win' : 'play',
    spare = status === 'win' ? Math.max(0, limit(s.mission) - elapsed) : 0,
    totalGain = gain + spare * 50;
  return {
    ...s,
    rook: to,
    lanterns,
    rescued: s.rescued + Number(pickup >= 0),
    health,
    turn,
    status,
    chain: nextChain,
    bestChain: Math.max(s.bestChain, nextChain),
    score: s.score + totalGain,
    ward: Math.max(wardUsed ? 0 : s.ward, Number(wardEarned)),
    bonusTurns,
    lastEvent:
      status === 'win'
        ? 'win'
        : status === 'loss'
          ? 'loss'
          : hit && !wardUsed
            ? 'hit'
            : wardEarned
              ? 'ward'
              : pickup >= 0
                ? 'lantern'
                : waiting
                  ? 'sail'
                  : 'sail',
    lastGain: totalGain,
  };
}
export const move = (s: State, to: Pos) =>
  s.status === 'play' && legal(s, to) ? advance(s, to) : s;
export const endTurn = (s: State) => (s.status === 'play' ? advance(s, s.rook, true) : s);
export function preview(s: State, to: Pos) {
  const ok = legal(s, to),
    after = ok ? move(s, to) : s,
    pickup = ok && s.lanterns.some((q) => same(q, to));
  return {
    legal: ok,
    path: ok ? route(s.rook, to) : [],
    danger: ok && threats(s).some((q) => same(q, to)),
    pickup,
    chain: ok ? after.chain : 0,
    gain: ok ? after.lastGain : 0,
    win: ok && after.status === 'win',
  };
}
export function medal(s: State) {
  if (s.status !== 'win') return 0;
  const efficient = s.turn - s.bonusTurns <= limit(s.mission) - 1;
  return s.health >= 2 && s.bestChain >= 3 && efficient ? 3 : s.health >= 2 ? 2 : 1;
}
export function validState(v: unknown): v is State {
  if (!v || typeof v !== 'object') return false;
  const s = v as State,
    m = s.mission,
    pos = (q: Pos) =>
      !!q &&
      Number.isInteger(q.x) &&
      Number.isInteger(q.y) &&
      q.x >= 0 &&
      q.x < 5 &&
      q.y >= 0 &&
      q.y < 6;
  if (!(
    s.version === 5 &&
    Number.isInteger(m) &&
    m >= 0 &&
    m < missions.length &&
    pos(s.rook) &&
    !walls(m).some((q) => same(q, s.rook)) &&
    Array.isArray(s.lanterns) &&
    s.lanterns.every(pos) &&
    Number.isInteger(s.health) &&
    s.health >= 0 &&
    s.health <= 3 &&
    Number.isInteger(s.turn) &&
    s.turn >= 0 &&
    ['play', 'win', 'loss'].includes(s.status) &&
    Number.isInteger(s.chain) &&
    s.chain >= 0 &&
    s.chain <= 3 &&
    Number.isInteger(s.bestChain) &&
    s.bestChain >= s.chain &&
    s.bestChain <= 3 &&
    Number.isInteger(s.score) &&
    s.score >= 0 &&
    [0, 1].includes(s.ward) &&
    Number.isInteger(s.bonusTurns) &&
    s.bonusTurns >= 0 &&
    ['wake', 'sail', 'lantern', 'ward', 'hit', 'win', 'loss'].includes(s.lastEvent) &&
    Number.isInteger(s.lastGain) &&
    s.lastGain >= 0
  ))
    return false;
  const chart = missionFor(m),
    keys = new Set(s.lanterns.map((q) => `${q.x},${q.y}`)),
    original = new Set(chart.lanterns.map((q) => `${q.x},${q.y}`)),
    elapsed = Math.max(0, s.turn - s.bonusTurns),
    maxBonus = Math.floor(chart.lanterns.length / 3);
  if (
    keys.size !== s.lanterns.length ||
    s.lanterns.some((q) => !original.has(`${q.x},${q.y}`)) ||
    !Number.isInteger(s.rescued) ||
    s.rescued < 0 ||
    s.rescued + s.lanterns.length !== chart.lanterns.length ||
    s.bonusTurns > maxBonus ||
    s.lastGain % 50 !== 0
  )
    return false;
  if (s.status === 'play') return s.health > 0 && elapsed < chart.limit;
  if (s.status === 'loss') return s.health === 0 || elapsed >= chart.limit;
  return s.health > 0 && s.lanterns.length === 0 && same(s.rook, chart.exit);
}
