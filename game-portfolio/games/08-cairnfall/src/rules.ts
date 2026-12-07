import Matter from 'matter-js';
import { config, type Trial, type BodySave, type Shape, type PhysicsEvent } from './sim/state';
import { restoreCairnHost, type BodyObservation, type CairnSave } from './sim/host';
export * from './sim/state';

export class CairnPhysics {
  engine = Matter.Engine.create({ gravity: { x: 0, y: 1, scale: 0.001 } });
  floor!: Matter.Body;
  stones: Matter.Body[] = [];
  events: PhysicsEvent[] = [];
  readonly host: ReturnType<typeof restoreCairnHost>;
  constructor(state: Trial | CairnSave, seed = 8) {
    this.host = restoreCairnHost(state, (state as Partial<CairnSave>).kernel, seed);
    this.setup();
  }
  get state(): Readonly<Omit<Trial, 'bodies' | 'medals'>> & {
    readonly bodies: readonly Readonly<BodySave>[];
    readonly medals: readonly number[];
  } {
    return this.host.getState().entities.trial;
  }
  // The renderer still addresses native Matter bodies; simulation counters use stable IDs.
  get rests(): ReadonlyMap<number, number> {
    const tracking = this.host.getState().entities.tracking;
    return new Map(this.stones.map((b) => [b.id, tracking[b.plugin.simId]?.rest ?? 0]));
  }
  private setup() {
    const state = this.state;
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
  private restore(b: BodySave) {
    const x = this.make(b.x, b.y, b.shape, b.a);
    x.plugin.simId = b.id;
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
    b.plugin.simId = this.host.getState().entities.nextStoneId;
    this.host.dispatch({ type: 'DROP', payload: { body: this.bodySave(b) } });
  }
  step() {
    if (this.state.ended) return;
    for (const b of this.stones)
      Matter.Body.applyForce(b, b.position, { x: this.state.gust * 0.000004, y: 0 });
    Matter.Engine.update(this.engine, 1000 / 60);
    const bodies: BodyObservation[] = this.stones.map((b) => ({
      ...this.bodySave(b),
      id: b.plugin.simId,
      speed: b.speed,
      angularSpeed: b.angularSpeed,
      bounds: { min: { ...b.bounds.min }, max: { ...b.bounds.max } },
    }));
    const result = this.host.dispatch({ type: 'STEP', payload: { bodies } });
    this.events.push(...result.events.map((event) => event.data as PhysicsEvent));
    for (const b of [...this.stones]) {
      if (b.position.y > 530) {
        Matter.Composite.remove(this.engine.world, b);
        this.stones = this.stones.filter((x) => x !== b);
      }
    }
    // Limit live-session replay memory to one minute of fixed steps. Saves retain the
    // exact current kernel checkpoint; transported action logs can still replay in full.
    if (result.snapshot.tick % 3600 === 0) this.host.load(this.host.save());
  }
  restart(trial: number) {
    this.host.dispatch({ type: 'START', payload: { trial } });
    this.dispose();
    this.engine = Matter.Engine.create({ gravity: { x: 0, y: 1, scale: 0.001 } });
    this.stones = [];
    this.ghost = undefined;
    this.events = [];
    this.setup();
  }
  dispose() {
    Matter.Composite.clear(this.engine.world, false);
    Matter.Engine.clear(this.engine);
  }
  private bodySave(b: Matter.Body): BodySave {
    const d = b.plugin.dims as { w: number; h: number; shape: Shape };
    return {
      id: b.plugin.simId,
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
  }
  snapshot(): Trial {
    return structuredClone(this.host.getState().entities.trial);
  }
  save(): CairnSave {
    return { ...this.snapshot(), kernel: this.host.save() };
  }
}
