import Matter from 'matter-js';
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
const names = ['Cinder', 'Harbor', 'Violet', 'Crown', 'Boreal', 'Saffron'],
  family: Family[] = ['relay', 'gates', 'storm', 'echo', 'choice', 'multiball'];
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
function finish(s: Save) {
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
      const day = new Date().toISOString().slice(0, 10);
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
export function registerHit(s: Save, relay: number, points: number, carrier = 0) {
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
  finish(s);
}
export type Snapshot = {
  ticks: number;
  launch: { x: number; y: number };
  cooldowns: [string, number][];
  balls: { x: number; y: number; vx: number; vy: number; angle: number; av: number }[];
};
export class Table {
  engine = Matter.Engine.create({ gravity: { x: 0, y: 1.05, scale: 0.001 } });
  world = this.engine.world;
  balls: Matter.Body[] = [];
  relays: Matter.Body[] = [];
  gates: Matter.Body[] = [];
  sensors: Matter.Body[] = [];
  ticks = 0;
  private launch = { x: -4, y: -13 };
  private cooldown = new Map<string, number>();
  constructor(public save: Save) {
    this.reset();
    if (save.physics) this.restore(save.physics);
  }
  private wall(x: number, y: number, w: number, h: number, a = 0) {
    return Matter.Bodies.rectangle(x, y, w, h, {
      isStatic: true,
      angle: a,
      restitution: 0.9,
      friction: 0,
    });
  }
  reset() {
    Matter.World.clear(this.world, false);
    this.balls = [];
    this.relays = [];
    this.gates = [];
    this.sensors = [];
    const st = stationFor(this.save),
      w = this.wall;
    Matter.World.add(this.world, [
      w(10, 280, 20, 560),
      w(350, 280, 20, 560),
      w(180, 8, 360, 16),
      w(91, 495, 130, 16, 0.52),
      w(269, 495, 130, 16, -0.52),
    ]);
    const pos = [
      [70, 130],
      [170, 110],
      [270, 130],
      [95, 245],
      [265, 245],
      [180, 300],
    ];
    st.relay.forEach((r, i) => {
      const p = pos[(i + st.layout) % pos.length],
        b = Matter.Bodies.circle(p[0], p[1], 14, {
          isStatic: true,
          isSensor: true,
          label: `relay:${r}`,
        });
      this.relays.push(b);
      this.sensors.push(b);
      Matter.World.add(this.world, b);
    });
    if (st.family === 'gates')
      for (const [key, x] of [115, 245].entries()) {
        const g = w(x, 270, 10, 110);
        this.gates.push(g);
        Matter.World.add(this.world, g);
        const k = Matter.Bodies.circle(x, 205, 15, {
          isStatic: true,
          isSensor: true,
          label: `gate:${key}`,
        });
        this.sensors.push(k);
        Matter.World.add(this.world, k);
      }
    if (st.family === 'choice')
      for (const [x, label] of [
        [85, 'amber'],
        [275, 'teal'],
      ] as const) {
        const s = Matter.Bodies.circle(x, 340, 20, { isStatic: true, isSensor: true, label });
        this.sensors.push(s);
        Matter.World.add(this.world, [s, w(x, 410, 80, 10, x < 180 ? 0.35 : -0.35)]);
      }
    if (st.family === 'storm') {
      const s = Matter.Bodies.circle(180, 230, 22, {
        isStatic: true,
        isSensor: true,
        label: 'storm',
      });
      this.sensors.push(s);
      Matter.World.add(this.world, s);
    }
    if (st.layout === 1)
      Matter.World.add(this.world, [w(105, 340, 80, 10, 0.4), w(255, 340, 80, 10, -0.4)]);
    if (st.layout === 2)
      Matter.World.add(this.world, [w(90, 390, 90, 10, -0.45), w(270, 390, 90, 10, 0.45)]);
    if (st.layout === 3)
      Matter.World.add(this.world, [w(180, 180, 120, 10, 0.2), w(180, 360, 36, 125)]);
    this.ball(300, 450);
    if (st.balls > 1) this.ball(60, 520);
  }
  ball(x: number, y: number) {
    const b = Matter.Bodies.circle(x, y, 10, {
      restitution: 0.95,
      friction: 0.001,
      frictionAir: 0.002,
      label: 'ball',
    });
    this.balls.push(b);
    Matter.World.add(this.world, b);
  }
  private hit(key: string) {
    const last = this.cooldown.get(key) ?? -999;
    if (this.ticks - last < 30) return false;
    this.cooldown.set(key, this.ticks);
    return true;
  }
  step() {
    if (this.save.ended) return [];
    this.ticks++;
    const st = stationFor(this.save);
    if (st.family === 'storm') {
      const q = this.sensors.find((s) => s.label === 'storm');
      if (q) Matter.Body.setPosition(q, { x: 180 + 110 * Math.sin(this.ticks / 45), y: 230 });
    }
    for (const b of this.balls)
      if (Matter.Vector.magnitude(b.velocity) > 20)
        Matter.Body.setVelocity(b, Matter.Vector.mult(Matter.Vector.normalise(b.velocity), 20));
    for (let substep = 0; substep < 3; substep++) Matter.Engine.update(this.engine, 1000 / 180);
    const events: TableEvent[] = [];
    for (const [carrier, b] of this.balls.entries()) {
      if (b.position.y > 575) {
        Matter.Body.setPosition(b, { x: 300, y: 450 });
        Matter.Body.setVelocity(b, { x: 0, y: 0 });
        this.save.streak = 0;
        this.save.streakTimer = 0;
        this.save.cleanChain = 0;
        this.save.lives = Math.max(0, this.save.lives - 1);
        if (this.save.lives === 0) this.save.ended = 'lost';
      }
      for (const s of this.sensors)
        if (
          Matter.Vector.magnitude(Matter.Vector.sub(b.position, s.position)) < 26 &&
          this.hit(`${s.label}:${this.sensors.indexOf(s)}:${carrier}`)
        ) {
          if (s.label.startsWith('relay:'))
            events.push({ type: 'relay', relay: Number(s.label.slice(6)), carrier });
          else if (s.label.startsWith('gate:'))
            events.push({ type: 'gate', key: Number(s.label.slice(5)) });
          else if (s.label === 'storm') events.push({ type: 'storm' });
          else events.push({ type: s.label as 'amber' | 'teal' });
          Matter.Body.setVelocity(b, { x: b.velocity.x * 1.08, y: b.velocity.y * 1.08 });
          if (Matter.Vector.magnitude(b.velocity) > 14)
            Matter.Body.setVelocity(b, Matter.Vector.mult(Matter.Vector.normalise(b.velocity), 14));
        }
    }
    return events;
  }
  sync() {
    this.gates.forEach(
      (g, i) => (g.collisionFilter.mask = this.save.gateKeys.includes(i) ? 0 : 0xffffffff),
    );
  }
  flip(left: boolean) {
    const boost = hasCircuit(this.save, 'vector coil') ? 1.32 : 1;
    for (const x of this.balls)
      if (x.position.y > 405)
        Matter.Body.applyForce(x, x.position, {
          x: (left ? -1 : 1) * 0.003 * boost,
          y: -0.005 * boost,
        });
  }
  aimLaunch(dx: number, dy: number) {
    this.launch = {
      x: Math.max(-12, Math.min(12, dx / 10)),
      y: -Math.max(8, Math.min(18, Math.abs(dy) / 12)),
    };
  }
  getLaunch() {
    const boost = hasCircuit(this.save, 'amber limiter') ? 1.15 : 1;
    return { x: this.launch.x * boost, y: this.launch.y * boost };
  }
  snapshot(): Snapshot {
    return {
      ticks: this.ticks,
      launch: { ...this.launch },
      cooldowns: [...this.cooldown.entries()],
      balls: this.balls.map((b) => ({
        x: b.position.x,
        y: b.position.y,
        vx: b.velocity.x,
        vy: b.velocity.y,
        angle: b.angle,
        av: b.angularVelocity,
      })),
    };
  }
  restore(s: Snapshot) {
    this.ticks = s.ticks;
    this.launch = { ...s.launch };
    this.cooldown = new Map(s.cooldowns);
    for (const [i, p] of s.balls.entries()) {
      const b = this.balls[i];
      if (!b) continue;
      Matter.Body.setPosition(b, { x: p.x, y: p.y });
      Matter.Body.setVelocity(b, { x: p.vx, y: p.vy });
      Matter.Body.setAngle(b, p.angle);
      Matter.Body.setAngularVelocity(b, p.av);
    }
    this.sync();
  }
  plunger() {
    const boost = hasCircuit(this.save, 'amber limiter') ? 1.15 : 1;
    for (const b of this.balls)
      if (b.position.y > 420)
        Matter.Body.setVelocity(b, {
          x: this.launch.x * boost,
          y: this.launch.y * boost,
        });
  }
}

function validSnapshot(v: unknown): v is Snapshot {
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
export function advance(table: Table) {
  const events = table.step();
  tickMission(table.save);
  for (const e of events) {
    if (e.type === 'relay')
      registerHit(table.save, e.relay, 100 * Math.max(1, table.save.mission), e.carrier);
    else if (e.type === 'gate') openGate(table.save, e.key);
    else if (e.type === 'storm') registerStorm(table.save);
    else chooseBand(table.save, e.type);
  }
  table.sync();
  return events;
}
