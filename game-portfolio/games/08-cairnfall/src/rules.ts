import Matter from 'matter-js';
export type Shape = 'slab' | 'pillar' | 'keystone' | 'wedge';
export type Objective = 'stack' | 'span' | 'offset' | 'lean' | 'shelter';
export type BodySave = {
  x: number;
  y: number;
  a: number;
  vx: number;
  vy: number;
  av: number;
  w: number;
  h: number;
  shape: Shape;
};
export type Trial = {
  v: 4;
  trial: number;
  stones: number;
  stable: number;
  target: number;
  gust: number;
  score: number;
  combo?: number;
  maxCombo?: number;
  spareBonus?: number;
  plinth: number;
  bodies: BodySave[];
  unlocked: number;
  medals: number[];
  objective: Objective;
  ended?: 'won' | 'lost';
};
export type PhysicsEvent = {
  type: 'settle' | 'fall' | 'impact' | 'win' | 'loss';
  x: number;
  y: number;
  combo?: number;
  points?: number;
};
export type TrialConfig = {
  title: string;
  objective: Objective;
  target: number;
  stones: number;
  gust: number;
  plinth: number;
  shapes: Shape[];
  note: string;
};
// Authored families make the objective change, not just the target count. Shape order is a constraint.
export const trials: TrialConfig[] = [
  ['First Rest', 'stack', 2, 5, 0, 300, ['slab', 'slab'], 'Find the centre of the broad footing.'],
  ['Tall Tale', 'stack', 3, 6, 0, 300, ['pillar', 'slab'], 'Lay a slab across tall stones.'],
  [
    'West Mark',
    'offset',
    2,
    5,
    0,
    280,
    ['slab', 'wedge'],
    'Keep all resting stones left of the orange line.',
  ],
  [
    'The Gap',
    'span',
    3,
    6,
    0,
    300,
    ['pillar', 'pillar', 'slab'],
    'Two uprights and a cap cross the target gap.',
  ],
  ['Counterweight', 'lean', 3, 7, 0, 260, ['wedge', 'pillar', 'slab'], 'Hold a deliberate lean.'],
  ['East Wind', 'stack', 3, 7, 1, 280, ['slab', 'pillar'], 'A broad base survives the breeze.'],
  [
    'Shelter One',
    'shelter',
    3,
    7,
    0,
    300,
    ['pillar', 'pillar', 'keystone'],
    'Leave clear air beneath a roof.',
  ],
  [
    'Twin Span',
    'span',
    3,
    8,
    -1,
    280,
    ['pillar', 'pillar', 'slab', 'wedge'],
    'Cap both banks through wind.',
  ],
  [
    'Far Cairn',
    'offset',
    3,
    7,
    0,
    240,
    ['slab', 'wedge', 'pillar'],
    'Keep all resting stones beyond the orange line.',
  ],
  ['Wind Brace', 'lean', 3, 8, 2, 260, ['wedge', 'slab', 'pillar'], 'Brace against a gust.'],
  [
    'Quiet Door',
    'shelter',
    4,
    9,
    1,
    300,
    ['pillar', 'pillar', 'keystone', 'slab'],
    'Keep an opening under the roof.',
  ],
  [
    'Long Answer',
    'span',
    4,
    10,
    -2,
    320,
    ['pillar', 'pillar', 'slab', 'wedge'],
    'A five-part bridge.',
  ],
  ['Redoubt', 'stack', 4, 9, 2, 220, ['wedge', 'pillar', 'slab'], 'Compact and interlocked.'],
  [
    'Split Footing',
    'span',
    4,
    10,
    1,
    300,
    ['pillar', 'pillar', 'slab', 'wedge'],
    'A second cap steadies the first.',
  ],
  [
    'Moon Offset',
    'offset',
    4,
    9,
    -1,
    250,
    ['wedge', 'slab', 'pillar'],
    'Keep every resting load on the left side.',
  ],
  [
    'Three Winds',
    'lean',
    4,
    10,
    3,
    280,
    ['wedge', 'pillar', 'slab', 'keystone'],
    'Plan for the gust.',
  ],
  [
    'Cairn Gate',
    'shelter',
    4,
    10,
    2,
    300,
    ['pillar', 'pillar', 'slab', 'keystone'],
    'Build a stable gate.',
  ],
  [
    'Double Arch',
    'shelter',
    5,
    11,
    -1,
    320,
    ['pillar', 'pillar', 'keystone', 'pillar'],
    'Two openings, one roof.',
  ],
  [
    'Needle Span',
    'span',
    5,
    11,
    3,
    240,
    ['pillar', 'pillar', 'slab', 'keystone'],
    'Use every shape.',
  ],
  [
    'Last Marker',
    'offset',
    5,
    11,
    -2,
    230,
    ['wedge', 'slab', 'pillar', 'keystone'],
    'Keep every resting load on the right side.',
  ],
  [
    'Sanctuary',
    'shelter',
    5,
    12,
    3,
    300,
    ['pillar', 'pillar', 'slab', 'keystone', 'slab'],
    'Complete shelter through wind.',
  ],
  [
    'Crown Bridge',
    'span',
    5,
    12,
    -3,
    340,
    ['pillar', 'pillar', 'slab', 'wedge', 'keystone'],
    'Final bridge.',
  ],
  [
    'Cairnfall',
    'lean',
    6,
    12,
    3,
    280,
    ['wedge', 'pillar', 'slab', 'pillar', 'keystone'],
    'A six-stone held lean.',
  ],
  [
    'Open Horizon',
    'shelter',
    6,
    12,
    -2,
    300,
    ['pillar', 'pillar', 'slab', 'keystone', 'slab', 'slab'],
    'Raise a final shelter with a clear doorway',
  ],
].map(([title, objective, target, stones, gust, plinth, shapes, note]) => ({
  title: title as string,
  objective: objective as Objective,
  target: target as number,
  stones: stones as number,
  gust: gust as number,
  plinth: plinth as number,
  shapes: shapes as Shape[],
  note: note as string,
}));
export const config = (trial: number) =>
  trials[Math.max(0, Math.min(trials.length - 1, trial - 1))];
export const chapter = (trial: number) => {
  if (trial <= 6) return { index: 1, name: 'BASALT FOOTING' };
  if (trial <= 12) return { index: 2, name: 'CROSSWIND RIDGE' };
  if (trial <= 18) return { index: 3, name: 'CANTILEVER PASS' };
  return { index: 4, name: 'SUMMIT SPIRE' };
};
// A deterministic QA plan, expressed in player inputs, proves every authored family has a
// concrete solution route. It is not shown to players and does not alter simulation rules.
export const adaptedPlan = (trial: number): [number, number][] => {
  const c = config(trial),
    count = c.target;
  if (c.objective === 'span')
    return [
      [160, 0],
      [260, 0],
      [210, 0],
      [210, 0],
      [210, 0],
      [210, 0],
    ].slice(0, count + 1) as [number, number][];
  if (c.objective === 'offset')
    return Array.from({ length: count }, () => [trial % 2 ? 145 : 275, 0] as [number, number]);
  if (c.objective === 'lean')
    return Array.from(
      { length: Math.min(c.stones, count + 3) },
      (_, i) => [210 + (i % 2 ? 4 : -4), 0] as [number, number],
    );
  if (c.objective === 'shelter')
    return [
      [170, 0],
      [250, 0],
      [210, 0],
      [210, 0],
      [210, 0],
      [210, 0],
      [210, 0],
      [210, 0],
    ].slice(0, Math.min(c.stones, count + 3)) as [number, number][];
  return Array.from({ length: Math.min(c.stones, count + 2) }, () => [210, 0] as [number, number]);
};
export const fresh = (trial = 1): Trial => {
  const c = config(trial);
  return {
    v: 4,
    trial,
    stones: c.stones,
    stable: 0,
    target: c.target,
    gust: c.gust,
    score: 0,
    combo: 0,
    maxCombo: 0,
    spareBonus: 0,
    plinth: c.plinth,
    bodies: [],
    unlocked: trial,
    medals: [],
    objective: c.objective,
  };
};
export function valid(value: unknown): value is Trial {
  if (!value || typeof value !== 'object') return false;
  const s = value as Trial;
  if (s.v !== 4 || !Number.isInteger(s.trial) || s.trial < 1 || s.trial > trials.length)
    return false;
  const c = config(s.trial);
  return (
    s.target === c.target &&
    s.gust === c.gust &&
    s.plinth === c.plinth &&
    s.objective === c.objective &&
    Number.isInteger(s.stones) &&
    s.stones >= 0 &&
    s.stones <= c.stones &&
    Number.isInteger(s.stable) &&
    s.stable >= 0 &&
    s.stable <= c.stones &&
    Number.isInteger(s.score) &&
    s.score >= 0 &&
    s.score <= c.stones * 250 &&
    (s.combo === undefined || (Number.isInteger(s.combo) && s.combo >= 0)) &&
    (s.maxCombo === undefined || (Number.isInteger(s.maxCombo) && s.maxCombo >= 0)) &&
    (s.spareBonus === undefined || (Number.isInteger(s.spareBonus) && s.spareBonus >= 0)) &&
    Number.isInteger(s.unlocked) &&
    s.unlocked >= s.trial &&
    s.unlocked <= trials.length &&
    Array.isArray(s.medals) &&
    new Set(s.medals).size === s.medals.length &&
    s.medals.every((n) => Number.isInteger(n) && n >= 1 && n <= trials.length) &&
    Array.isArray(s.bodies) &&
    s.bodies.length <= c.stones &&
    s.bodies.every(
      (b) =>
        b &&
        ['x', 'y', 'a', 'vx', 'vy', 'av', 'w', 'h'].every((k) =>
          Number.isFinite(b[k as keyof BodySave]),
        ) &&
        Math.abs(b.x) < 2000 &&
        Math.abs(b.y) < 2000 &&
        Math.abs(b.vx) < 100 &&
        Math.abs(b.vy) < 100 &&
        Math.abs(b.av) < 10 &&
        b.w > 0 &&
        b.h > 0 &&
        b.w <= 130 &&
        b.h <= 90 &&
        ['slab', 'pillar', 'keystone', 'wedge'].includes(b.shape),
    ) &&
    (!s.ended || ['won', 'lost'].includes(s.ended))
  );
}
export class CairnPhysics {
  engine = Matter.Engine.create({ gravity: { x: 0, y: 1, scale: 0.001 } });
  floor: Matter.Body;
  stones: Matter.Body[] = [];
  rests = new Map<number, number>();
  settled = new Set<number>();
  events: PhysicsEvent[] = [];
  private impacted = new Set<number>();
  constructor(public state: Trial) {
    this.floor = Matter.Bodies.rectangle(210, 440, state.plinth, 16, {
      isStatic: true,
      friction: 0.95,
    });
    if (state.objective === 'span') {
      const left = Matter.Bodies.rectangle(
        210 - state.plinth / 4 - 18,
        440,
        state.plinth / 2 - 36,
        16,
        { isStatic: true, friction: 0.95 },
      );
      const right = Matter.Bodies.rectangle(
        210 + state.plinth / 4 + 18,
        440,
        state.plinth / 2 - 36,
        16,
        { isStatic: true, friction: 0.95 },
      );
      Matter.Composite.add(this.engine.world, [left, right]);
    } else {
      if (state.objective === 'lean')
        Matter.Body.setAngle(this.floor, (state.trial % 2 ? 1 : -1) * 0.12);
      Matter.Composite.add(this.engine.world, this.floor);
    }
    for (const b of state.bodies) this.restore(b);
  }
  private dims(shape: Shape) {
    return shape === 'pillar'
      ? { w: 36, h: 76 }
      : shape === 'keystone'
        ? { w: 74, h: 34 }
        : shape === 'wedge'
          ? { w: 92, h: 30 }
          : { w: 112, h: 30 };
  }
  private make(x: number, y: number, shape: Shape, angle = 0) {
    const d = this.dims(shape);
    const options = {
      chamfer: { radius: 7 },
      friction: 0.9,
      restitution: 0,
      angle,
      plugin: { dims: { ...d, shape } },
    };
    return shape === 'wedge'
      ? Matter.Bodies.trapezoid(x, y, d.w, d.h, 0.5, options)
      : shape === 'keystone'
        ? Matter.Bodies.trapezoid(x, y, d.w, d.h, -0.3, options)
        : Matter.Bodies.rectangle(x, y, d.w, d.h, options);
  }
  nextShapes(count = 4): Shape[] {
    const c = config(this.state.trial);
    const out: Shape[] = [];
    const total = Math.min(count, this.state.stones);
    for (let i = 0; i < total; i++) {
      out.push(c.shapes[(c.stones - this.state.stones + i) % c.shapes.length]);
    }
    return out;
  }
  landingY(x: number, angle: number): number {
    const c = config(this.state.trial);
    const shape = c.shapes[(c.stones - this.state.stones) % c.shapes.length];
    const d = this.dims(shape);
    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));
    const halfW = (d.w * cos + d.h * sin) / 2;
    const halfH = (d.w * sin + d.h * cos) / 2;
    let surfaceY = 520;
    const checkStatic = (bx: number, bw: number, by: number, bh: number) => {
      if (x + halfW > bx - bw / 2 && x - halfW < bx + bw / 2) {
        surfaceY = Math.min(surfaceY, by - bh / 2);
      }
    };
    if (this.state.objective === 'span') {
      const gapW = this.state.plinth / 2 - 36;
      checkStatic(210 - this.state.plinth / 4 - 18, gapW, 440, 16);
      checkStatic(210 + this.state.plinth / 4 + 18, gapW, 440, 16);
    } else {
      const tiltOffset =
        this.state.objective === 'lean'
          ? Math.tan((this.state.trial % 2 ? 1 : -1) * 0.12) * (x - 210)
          : 0;
      if (Math.abs(x - 210) < this.state.plinth / 2 + halfW) {
        surfaceY = Math.min(surfaceY, 432 + tiltOffset);
      }
    }
    for (const b of this.stones) {
      if (x + halfW > b.bounds.min.x && x - halfW < b.bounds.max.x) {
        surfaceY = Math.min(surfaceY, b.bounds.min.y);
      }
    }
    return Math.max(72, Math.min(480, surfaceY - halfH));
  }
  private ghost?: Matter.Body;
  preview(x: number, y: number, angle: number) {
    const c = config(this.state.trial),
      shape = c.shapes[(c.stones - this.state.stones) % c.shapes.length];
    if (!this.ghost || this.ghost.plugin.dims.shape !== shape)
      this.ghost = this.make(x, y, shape, angle);
    Matter.Body.setPosition(this.ghost, { x, y });
    Matter.Body.setAngle(this.ghost, angle);
    return this.ghost;
  }
  restore(b: BodySave) {
    const x = this.make(b.x, b.y, b.shape, b.a);
    Matter.Body.setVelocity(x, { x: b.vx, y: b.vy });
    Matter.Body.setAngularVelocity(x, b.av);
    this.stones.push(x);
    Matter.Composite.add(this.engine.world, x);
  }
  drop(x: number, rotation: number) {
    if (this.state.stones <= 0 || this.state.ended) return;
    const c = config(this.state.trial),
      shape = c.shapes[(c.stones - this.state.stones) % c.shapes.length],
      d = this.dims(shape),
      top = this.stones.length ? Math.min(...this.stones.map((s) => s.bounds.min.y)) : 440,
      spawn = Math.max(56, top - d.h / 2 - 18),
      b = this.make(Math.max(20, Math.min(400, x)), spawn, shape, rotation);
    Matter.Composite.add(this.engine.world, b);
    this.stones.push(b);
    this.state.stones--;
  }
  step() {
    if (this.state.ended) return;
    for (const b of this.stones)
      Matter.Body.applyForce(b, b.position, { x: this.state.gust * 0.000004, y: 0 });
    Matter.Engine.update(this.engine, 1000 / 60);
    for (const b of [...this.stones]) {
      if (!this.impacted.has(b.id) && b.position.y > 160 && b.speed < 1.2 && b.velocity.y < 1.0) {
        this.impacted.add(b.id);
        this.events.push({ type: 'impact', x: b.position.x, y: b.position.y });
      }
      if (b.position.y > 530) {
        Matter.Composite.remove(this.engine.world, b);
        this.stones = this.stones.filter((x) => x !== b);
        this.rests.delete(b.id);
        this.settled.delete(b.id);
        this.impacted.delete(b.id);
        this.state.combo = 0;
        this.events.push({ type: 'fall', x: b.position.x, y: 500 });
      }
    }
    let stable = 0;
    for (const b of this.stones) {
      const ok = b.position.y < 435 && b.speed < 0.15 && Math.abs(b.angularSpeed) < 0.02;
      const n = ok ? (this.rests.get(b.id) ?? 0) + 1 : 0;
      this.rests.set(b.id, n);
      if (n === 0) this.settled.delete(b.id);
      if (n >= 120) {
        stable++;
        if (!this.settled.has(b.id)) {
          this.settled.add(b.id);
          const nextCombo = (this.state.combo ?? 0) + 1;
          this.state.combo = nextCombo;
          this.state.maxCombo = Math.max(this.state.maxCombo ?? 0, nextCombo);
          const windBonus = Math.abs(this.state.gust) * 5;
          const pts = 10 * nextCombo + windBonus;
          this.state.score += pts;
          this.events.push({
            type: 'settle',
            x: b.position.x,
            y: b.position.y,
            combo: nextCombo,
            points: pts,
          });
        }
      }
    }
    this.state.stable = stable;
    this.state.score = Math.max(this.state.score, stable * 10);
    const bodies = this.stones.filter((b) => this.rests.get(b.id)! >= 120);
    const xs = bodies.map((b) => b.position.x);
    const c = config(this.state.trial);
    const roof = bodies.find(
      (b) => b.bounds.min.x < 191 && b.bounds.max.x > 229 && b.bounds.max.y < 395,
    );
    const doorwayClear =
      !!roof &&
      bodies
        .filter((b) => b !== roof)
        .every(
          (b) =>
            b.bounds.max.x <= 192 || b.bounds.min.x >= 228 || b.bounds.max.y <= roof.bounds.max.y,
        );
    const bridged = bodies.some(
      (b) => b.bounds.min.x < 174 && b.bounds.max.x > 246 && b.position.y < 420,
    );
    const tilted = bodies.some((b) => Math.abs(b.angle) > 0.075 && Math.abs(b.angle) < 0.45);
    const objective =
      stable >= this.state.target &&
      (c.objective === 'stack' ||
        (c.objective === 'offset' &&
          (this.state.trial % 2 ? xs.every((x) => x < 190) : xs.every((x) => x > 230))) ||
        (c.objective === 'lean' && tilted) ||
        (c.objective === 'span' && bridged) ||
        (c.objective === 'shelter' && doorwayClear));

    if (objective) {
      this.state.ended = 'won';
      const spare = this.state.stones * 25;
      this.state.spareBonus = spare;
      this.state.score += spare;
      this.state.unlocked = Math.max(
        this.state.unlocked,
        Math.min(trials.length, this.state.trial + 1),
      );
      if (!this.state.medals.includes(this.state.trial)) this.state.medals.push(this.state.trial);
      this.events.push({ type: 'win', x: 210, y: 260, points: spare });
    } else if (this.state.stones === 0 && this.stones.every((b) => this.rests.get(b.id)! >= 120)) {
      this.state.ended = 'lost';
      this.events.push({ type: 'loss', x: 210, y: 260 });
    }
  }
  dispose() {
    Matter.Composite.clear(this.engine.world, false);
    Matter.Engine.clear(this.engine);
  }
  snapshot() {
    this.state.bodies = this.stones.map((b) => {
      const d = b.plugin.dims as { w: number; h: number; shape: Shape };
      return {
        x: b.position.x,
        y: b.position.y,
        a: b.angle,
        vx: b.velocity.x,
        vy: b.velocity.y,
        av: b.angularVelocity,
        w: d.w,
        h: d.h,
        shape: d.shape,
      };
    });
    return this.state;
  }
}
