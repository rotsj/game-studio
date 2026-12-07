export type Family = 'relay' | 'gates' | 'storm' | 'echo' | 'choice' | 'multiball';

export type Station = {
  id: number;
  title: string;
  family: Family;
  target: number;
  relay: number[];
  balls: number;
  note: string;
  layout: number;
};

export type Snapshot = {
  ticks: number;
  launch: { x: number; y: number };
  cooldowns: [string, number][];
  balls: { x: number; y: number; vx: number; vy: number; angle: number; av: number }[];
};

export type Save = {
  v: 2;
  station: number;
  unlocked: number;
  tuned: number;
  circuits: string[];
  best: number[];
  mode: 'campaign' | 'daily' | 'endless';
  lives: number;
  score: number;
  mission: number;
  relay: number[];
  gateKeys: number[];
  carrierHits: number[];
  gate: number;
  branch?: 'amber' | 'teal';
  echo: number;
  combo: number;
  streak: number;
  streakTimer: number;
  cleanChain: number;
  stormHits: number;
  active: boolean;
  chain: number;
  bestChain: number;
  daily: Record<string, number>;
  physics: Snapshot | null;
  ended?: 'won' | 'lost';
  settings: { music: boolean; sfx: boolean; reducedMotion: boolean };
};

export type TableEvent =
  | { type: 'relay'; relay: number; carrier: number }
  | { type: 'gate'; key: number }
  | { type: 'storm' }
  | { type: 'amber' | 'teal' };

const names = ['Cinder', 'Harbor', 'Violet', 'Crown', 'Boreal', 'Saffron'];
const family: Family[] = ['relay', 'gates', 'storm', 'echo', 'choice', 'multiball'];

export const stations: Station[] = Array.from({ length: 42 }, (_, id) => {
  const f = family[Math.floor(id / 7) % 6],
    chapter = Math.floor(id / 7),
    relay = Array.from({ length: 3 + (id % 3) }, (_, i) => (i * 2 + chapter) % 6);
  return {
    id,
    title: `${names[chapter]} ${String((id % 7) + 1).padStart(2, '0')}`,
    family: f,
    target: 350 * relay.length + (id % 7) * 55,
    relay,
    balls: f === 'multiball' ? 2 : 1,
    layout: id % 4,
    note: {
      relay: 'Route the numbered relay lamps in order.',
      gates: 'Strike both brass gate keys; their lanes then open.',
      storm: 'Time a moving storm lens; storm hits double a relay.',
      echo: 'Repeat the phrase before its echo meter drains.',
      choice: 'Hit a fork band. Amber is safer; teal pays more.',
      multiball: 'Two carriers must contribute; protect both under the relay phrase.',
    }[f],
  };
});

export const fresh = (station = 0): Save => ({
  v: 2,
  station,
  unlocked: 0,
  tuned: 0,
  circuits: [],
  best: Array(42).fill(0),
  mode: 'campaign',
  lives: 3,
  score: 0,
  mission: 0,
  relay: [],
  gateKeys: [],
  carrierHits: [],
  gate: 0,
  echo: 0,
  combo: 0,
  streak: 0,
  streakTimer: 0,
  cleanChain: 0,
  stormHits: 0,
  active: false,
  chain: 0,
  bestChain: 0,
  daily: {},
  physics: null,
  settings: { music: true, sfx: true, reducedMotion: false },
});

export function validSnapshot(v: unknown): v is Snapshot {
  const p = v as Snapshot;
  return (
    !!p &&
    Number.isFinite(p.ticks) &&
    p.ticks >= 0 &&
    !!p.launch &&
    Number.isFinite(p.launch.x) &&
    Number.isFinite(p.launch.y) &&
    Array.isArray(p.cooldowns) &&
    p.cooldowns.length <= 100 &&
    p.cooldowns.every(
      (k) => Array.isArray(k) && typeof k[0] === 'string' && Number.isFinite(k[1]),
    ) &&
    Array.isArray(p.balls) &&
    p.balls.length >= 1 &&
    p.balls.length <= 2 &&
    p.balls.every(
      (b) =>
        ['x', 'y', 'vx', 'vy', 'angle', 'av'].every((k) =>
          Number.isFinite(b[k as keyof typeof b]),
        ) &&
        b.x > -100 &&
        b.x < 500 &&
        b.y > -100 &&
        b.y < 700,
    )
  );
}

export const valid = (x: unknown): x is Save => {
  const s = x as Save;
  return (
    !!s &&
    s.v === 2 &&
    Number.isInteger(s.station) &&
    s.station >= 0 &&
    s.station < 42 &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= 0 &&
    s.unlocked < 42 &&
    Number.isFinite(s.score) &&
    s.score >= 0 &&
    Number.isInteger(s.lives) &&
    s.lives >= 0 &&
    s.lives <= 3 &&
    Number.isInteger(s.tuned) &&
    s.tuned >= 0 &&
    (s.mode === 'campaign' || s.mode === 'daily' || s.mode === 'endless') &&
    Number.isInteger(s.mission) &&
    s.mission >= 0 &&
    s.mission <= 6 &&
    Array.isArray(s.best) &&
    s.best.length === 42 &&
    s.best.every((n) => Number.isFinite(n) && n >= 0) &&
    Array.isArray(s.relay) &&
    s.relay.length <= 8 &&
    s.relay.every((n) => Number.isInteger(n) && n >= 0 && n < 6) &&
    Array.isArray(s.gateKeys) &&
    s.gateKeys.length <= 2 &&
    s.gateKeys.every((n) => n === 0 || n === 1) &&
    Array.isArray(s.carrierHits) &&
    s.carrierHits.length <= 2 &&
    s.carrierHits.every((n) => n === 0 || n === 1) &&
    Array.isArray(s.circuits) &&
    s.circuits.length <= 4 &&
    s.circuits.every((n) =>
      ['vector coil', 'amber limiter', 'echo valve', 'storm lens'].includes(n),
    ) &&
    typeof s.active === 'boolean' &&
    Number.isInteger(s.chain) &&
    s.chain >= 0 &&
    Number.isInteger(s.bestChain) &&
    s.bestChain >= 0 &&
    Number.isInteger(s.stormHits) &&
    s.stormHits >= 0 &&
    Number.isFinite(s.combo) &&
    s.combo >= 0 &&
    Number.isInteger(s.streak) &&
    s.streak >= 0 &&
    Number.isInteger(s.streakTimer) &&
    s.streakTimer >= 0 &&
    Number.isInteger(s.cleanChain) &&
    s.cleanChain >= 0 &&
    Number.isFinite(s.echo) &&
    s.echo >= 0 &&
    Number.isInteger(s.gate) &&
    s.gate >= 0 &&
    s.gate <= 2 &&
    !!s.daily &&
    Object.values(s.daily).every((n) => Number.isFinite(n) && n >= 0) &&
    (s.physics === null || validSnapshot(s.physics)) &&
    (!s.ended || ['won', 'lost'].includes(s.ended)) &&
    (!s.branch || ['amber', 'teal'].includes(s.branch)) &&
    typeof s.settings?.music === 'boolean' &&
    typeof s.settings.sfx === 'boolean' &&
    typeof s.settings.reducedMotion === 'boolean'
  );
};

export const hasCircuit = (s: Save, key: string) => s.mode !== 'daily' && s.circuits.includes(key);
export const stationFor = (s: Save) => stations[s.station];

export function finish(s: Save, dayKey?: string) {
  if (s.ended) return;
  const st = stationFor(s);
  if (
    s.mission >= st.relay.length &&
    s.score >= st.target &&
    (st.family !== 'gates' || s.gate >= 2) &&
    (st.family !== 'choice' || !!s.branch) &&
    (st.family !== 'multiball' || s.carrierHits.length >= 2) &&
    (st.family !== 'storm' || s.stormHits > 0)
  ) {
    s.ended = 'won';
    s.score += s.lives * 150;
    if (s.mode === 'campaign') s.unlocked = Math.max(s.unlocked, Math.min(41, s.station + 1));
    if (s.mode === 'daily') {
      const day = dayKey ?? new Date().toISOString().slice(0, 10);
      s.daily[day] = Math.max(s.daily[day] ?? 0, s.score);
    }
    s.tuned++;
    if (s.mode === 'endless') s.bestChain = Math.max(s.bestChain, s.chain + 1);
    s.best[s.station] = Math.max(s.best[s.station], s.score);
    if (s.tuned % 4 === 0) {
      const circuit = ['vector coil', 'amber limiter', 'echo valve', 'storm lens'][
        (s.tuned / 4 - 1) % 4
      ];
      if (!s.circuits.includes(circuit)) s.circuits.push(circuit);
    }
  }
}

export function tickMission(s: Save) {
  if (s.ended) return;
  if (stationFor(s).family === 'echo' && s.echo > 0) {
    s.echo--;
    if (!s.echo) s.mission = Math.max(0, s.mission - 1);
  }
  if (s.combo > 0) s.combo--;
  if (s.streakTimer > 0) {
    s.streakTimer--;
    if (!s.streakTimer) s.streak = 0;
  }
}

export function chooseBand(s: Save, band: 'amber' | 'teal') {
  if (!s.ended && stationFor(s).family === 'choice' && !s.branch) {
    s.branch = band;
    s.score += band === 'teal' ? 350 : 120;
  }
}

export function openGate(s: Save, key: number) {
  if (
    !s.ended &&
    stationFor(s).family === 'gates' &&
    (key === 0 || key === 1) &&
    !s.gateKeys.includes(key)
  ) {
    s.gateKeys.push(key);
    s.gate = s.gateKeys.length;
    s.score += 175;
  }
}

export function registerStorm(s: Save) {
  if (!s.ended && stationFor(s).family === 'storm') {
    s.combo = hasCircuit(s, 'storm lens') ? 240 : 120;
    s.stormHits++;
    s.score += 180;
  }
}

export function registerHit(s: Save, relay: number, points: number, carrier = 0, dayKey?: string) {
  if (s.ended) return;
  const st = stationFor(s);
  s.streak = Math.min(5, s.streak + 1);
  s.streakTimer = 300;
  const streakMult = Math.max(1, s.streak);
  s.score += Math.round(
    points *
      streakMult *
      (s.combo > 0 ? 2 : 1) *
      (st.family === 'choice' && s.branch === 'teal' ? 1.6 : 1) *
      (st.family === 'multiball' ? 1 + Math.min(2, s.mission * 0.4) : 1),
  );
  if (st.family === 'multiball' && !s.carrierHits.includes(carrier)) s.carrierHits.push(carrier);
  if (st.family === 'gates' && s.gate < 2) return;
  if (st.relay[s.mission] === relay) {
    s.mission++;
    s.relay.push(relay);
    s.cleanChain++;
    if (st.family === 'multiball' && !s.carrierHits.includes(carrier)) s.carrierHits.push(carrier);
    s.score += 250 + (s.cleanChain >= 2 ? 75 * s.cleanChain : 0);
    s.echo = st.family === 'echo' ? (hasCircuit(s, 'echo valve') ? 1200 : 900) : 0;
  } else {
    s.cleanChain = 0;
    if (st.family === 'echo' && s.mission) s.combo = 0;
  }
  finish(s, dayKey);
}
