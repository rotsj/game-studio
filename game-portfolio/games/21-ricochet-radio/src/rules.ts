import Matter from 'matter-js';
import {
  chooseBand,
  fresh,
  hasCircuit,
  openGate,
  registerHit,
  registerStorm,
  stationFor,
  stations,
  tickMission,
  valid,
  validSnapshot,
  type Family,
  type Save,
  type Snapshot,
  type Station,
  type TableEvent,
} from './sim/rules';

export {
  chooseBand,
  fresh,
  hasCircuit,
  openGate,
  registerHit,
  registerStorm,
  stationFor,
  stations,
  tickMission,
  valid,
  validSnapshot,
  type Family,
  type Save,
  type Snapshot,
  type Station,
  type TableEvent,
};

export type PhysicsObservation = {
  events: TableEvent[];
  drainedCount: number;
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

  stepPhysics(): PhysicsObservation {
    if (this.save.ended) return { events: [], drainedCount: 0 };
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
    let drainedCount = 0;
    for (const [carrier, b] of this.balls.entries()) {
      if (b.position.y > 575) {
        Matter.Body.setPosition(b, { x: 300, y: 450 });
        Matter.Body.setVelocity(b, { x: 0, y: 0 });
        drainedCount++;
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
    return { events, drainedCount };
  }

  step(): TableEvent[] {
    const { events, drainedCount } = this.stepPhysics();
    for (let i = 0; i < drainedCount; i++) {
      this.save.streak = 0;
      this.save.streakTimer = 0;
      this.save.cleanChain = 0;
      this.save.lives = Math.max(0, this.save.lives - 1);
      if (this.save.lives === 0) this.save.ended = 'lost';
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

export function advance(table: Table, dayKey?: string) {
  const events = table.step();
  tickMission(table.save);
  for (const e of events) {
    if (e.type === 'relay')
      registerHit(table.save, e.relay, 100 * Math.max(1, table.save.mission), e.carrier, dayKey);
    else if (e.type === 'gate') openGate(table.save, e.key);
    else if (e.type === 'storm') registerStorm(table.save);
    else chooseBand(table.save, e.type);
  }
  table.sync();
  return events;
}
