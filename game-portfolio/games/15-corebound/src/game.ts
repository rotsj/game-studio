import Matter from 'matter-js';
import { contactListener } from './contacts';
import type { EngineHost } from '@nullbound/core';
import { type ToolId } from './content';
import {
  comboMultiplier,
  createCoreboundHost,
  findUnsupportedBlockIds,
  hydrateDepth,
  stageModifier,
  validGame,
  type BallState,
  type BlockState,
  type CoreboundAction,
  type CoreboundSnapshot,
  type GameState,
  type Mode,
  type PhysicsObservation,
} from './sim/kernel';

export {
  comboMultiplier,
  hydrateDepth,
  stageModifier,
  validGame,
  type BallState,
  type BlockState,
  type GameState,
  type Mode,
};

const { Engine, World, Bodies, Body, Events, Composite, Vector } = Matter;

type BodyMeta = { type: 'ball'; id: number } | { type: 'block'; id: string } | { type: 'wall' };
type Runtime = {
  engine: Matter.Engine;
  bodies: Map<number, Matter.Body>;
  blocks: Map<string, Matter.Body>;
  seen: Map<string, number>;
  wallBounces: number;
};
const runtimes = new WeakMap<GameState, Runtime>();
const hosts = new WeakMap<GameState, EngineHost<CoreboundAction, CoreboundSnapshot>>();

const width = 420,
  height = 700,
  launchX = 210,
  launchY = 648;

const note = (g: GameState, text: string) => {
  g.log = [text, ...g.log].slice(0, 5);
};
/** A rig carries one active module; Drill is the permanent starter bit. */
const tool = (g: GameState, id: ToolId) => id === 'drill' || g.tool === id;

function hostFor(g: GameState): EngineHost<CoreboundAction, CoreboundSnapshot> {
  let host = hosts.get(g);
  if (!host) {
    host = createCoreboundHost(g.seed);
    host.dispatch({ type: 'HYDRATE', payload: { game: g } });
    hosts.set(g, host);
  }
  return host;
}

function syncFromHost(g: GameState, host: EngineHost<CoreboundAction, CoreboundSnapshot>) {
  Object.assign(g, host.getState().entities.game);
}

function syncHostIfDiverged(g: GameState, host: EngineHost<CoreboundAction, CoreboundSnapshot>) {
  const snap = host.getState().entities.game;
  if (
    snap.status !== g.status ||
    snap.volley !== g.volley ||
    snap.bank !== g.bank ||
    snap.tool !== g.tool ||
    snap.owned.length !== g.owned.length
  ) {
    host.dispatch({ type: 'HYDRATE', payload: { game: g } });
  }
}

export function serializeKernel(g: GameState): string {
  return hostFor(g).save();
}

// A legacy ball snapshot describes the start of its last tick. Replaying a
// bounded volley reconstructs Matter's post-step positions and contact cache.
export type FlightCheckpoint = {
  start: GameState;
  angle: number;
  power: number;
  overdrive: boolean;
  wallBounces: number;
};
export function flightCheckpoint(
  g: GameState,
  angle: number,
  power: number,
  overdrive: boolean,
): FlightCheckpoint {
  return {
    start: structuredClone(g),
    angle,
    power,
    overdrive,
    wallBounces: runtimes.get(g)?.wallBounces ?? 0,
  };
}

export function restoreWithKernel(
  g: GameState,
  serialized?: string,
  flight?: FlightCheckpoint,
): GameState {
  const host = createCoreboundHost(g.seed);
  let loaded = false;
  if (serialized) {
    try {
      host.load(serialized);
      loaded = true;
    } catch {
      loaded = false;
    }
  }
  if (!loaded) {
    host.dispatch({ type: 'HYDRATE', payload: { game: g } });
  }
  const next = structuredClone(host.getState().entities.game);
  try {
    if (
      flight &&
      next.status === 'flight' &&
      validGame(flight.start) &&
      flight.start.status === 'aim' &&
      flight.start.seed === next.seed &&
      flight.start.sector === next.sector &&
      flight.start.shots + 1 === next.shots &&
      Number.isInteger(flight.wallBounces) &&
      flight.wallBounces >= 0 &&
      Number.isFinite(flight.angle) &&
      flight.power >= 7 &&
      flight.power <= 13 &&
      next.ticks >= flight.start.ticks &&
      next.ticks - flight.start.ticks <= 182
    ) {
      const replay = structuredClone(flight.start);
      build(replay);
      runtimes.get(replay)!.wallBounces = flight.wallBounces;
      launchInternal(replay, flight.angle, flight.power, flight.overdrive, false);
      stepInternal(replay, next.ticks - replay.ticks, false);
      if (
        replay.status === next.status &&
        JSON.stringify(replay.balls) === JSON.stringify(next.balls) &&
        JSON.stringify(replay.blocks) === JSON.stringify(next.blocks)
      ) {
        Object.assign(replay, next);
        hosts.set(replay, host);
        return replay;
      }
    }
  } catch {
    // A damaged optional release record must not invalidate a usable v1 save.
  }
  hosts.set(next, host);
  return rebuild(next);
}

export function createGame(seed = 101, mode: Mode = 'campaign', sector = 0): GameState {
  const actual = mode === 'daily' ? Math.floor(seed) : seed;
  const host = createCoreboundHost(actual);
  if (mode !== 'campaign' || sector !== 0) {
    host.dispatch({ type: 'START', payload: { mode, sector } });
  }
  const g = structuredClone(host.getState().entities.game);
  hosts.set(g, host);
  build(g);
  return g;
}

function rectangleFor(b: BlockState) {
  return Bodies.rectangle(b.x, b.y, 34, 34, {
    isStatic: true,
    restitution: 0.86,
    friction: 0,
    label: `block:${b.id}`,
    plugin: { meta: { type: 'block', id: b.id } satisfies BodyMeta },
  });
}

function build(g: GameState) {
  const engine = Engine.create({ gravity: { x: 0, y: 0, scale: 0 } }),
    walls = [
      Bodies.rectangle(width / 2, 0, width, 20, {
        isStatic: true,
        label: 'wall:top',
        plugin: { meta: { type: 'wall' } satisfies BodyMeta },
      }),
      Bodies.rectangle(0, height / 2, 20, height, {
        isStatic: true,
        label: 'wall:left',
        plugin: { meta: { type: 'wall' } satisfies BodyMeta },
      }),
      Bodies.rectangle(width, height / 2, 20, height, {
        isStatic: true,
        label: 'wall:right',
        plugin: { meta: { type: 'wall' } satisfies BodyMeta },
      }),
    ];
  const rt: Runtime = {
    engine,
    bodies: new Map(),
    blocks: new Map(),
    seen: new Map(),
    wallBounces: 0,
  };
  for (const b of g.blocks.filter((b) => b.alive)) {
    const body = rectangleFor(b);
    rt.blocks.set(b.id, body);
    World.add(engine.world, body);
  }
  World.add(engine.world, walls);
  Events.on(engine, 'collisionStart', (event) => {
    for (const pair of event.pairs) collision(g, rt, pair);
  });
  runtimes.set(g, rt);
}

function blockAt(g: GameState, id: string) {
  return g.blocks.find((b) => b.id === id);
}

function collision(g: GameState, rt: Runtime, pair: Matter.Pair) {
  const { bodyA: a, bodyB: b } = pair;
  const am = a.plugin.meta as BodyMeta | undefined,
    bm = b.plugin.meta as BodyMeta | undefined;
  const ballMeta = am?.type === 'ball' ? am : bm?.type === 'ball' ? bm : undefined,
    blockMeta = am?.type === 'block' ? am : bm?.type === 'block' ? bm : undefined;
  if (ballMeta && blockMeta) {
    const ball = g.balls.find((x) => x.id === ballMeta.id),
      block = blockAt(g, blockMeta.id);
    if (!ball || !ball.alive || !block?.alive) return;
    const key = `${ball.id}:${block.id}`,
      last = rt.seen.get(key) ?? -999;
    if (g.ticks - last < 4) return;
    rt.seen.set(key, g.ticks);
    const hp = block.hp;
    const point = pair.collision.supports[0] ?? block;
    hitBlock(g, rt, ball, block);
    contactListener(g)?.({
      id: block.id,
      kind: block.kind,
      x: point.x,
      y: point.y,
      damage: hp - block.hp,
    });
  } else if (ballMeta && (am?.type === 'wall' || bm?.type === 'wall')) {
    rt.wallBounces++;
    const point = pair.collision.supports[0] ?? a.position;
    contactListener(g)?.({ kind: 'wall', x: point.x, y: point.y });
    if (tool(g, 'prism') && rt.wallBounces === 1) {
      const ball = g.balls.find((x) => x.id === ballMeta.id);
      if (ball) {
        for (const near of g.blocks.filter(
          (x) =>
            x.alive &&
            x.kind === 'glass' &&
            Math.abs(x.x - ball.x) < 100 &&
            Math.abs(x.y - ball.y) < 100,
        ))
          damage(g, rt, near, 1, 'prism');
      }
    }
  }
}

function hitBlock(g: GameState, rt: Runtime, ball: BallState, block: BlockState) {
  let amount = ball.damage + (tool(g, 'drill') ? 1 : 0) + g.upgrades[g.tool];
  if (block.kind === 'armor') {
    if (ball.phase) ball.phase = false;
    else amount = Math.max(1, amount - 2);
  }
  if (block.kind === 'glass') amount += 2;
  if (block.kind === 'anchor') amount = Math.max(1, amount - 1);
  // Pressure worlds expose a hot core seam. Every physical core impact gets
  // the displayed +2, while an armed overdrive adds its own +2 to all targets.
  if (block.core && g.stageModifier === 'pressure') amount += 2;
  damage(g, rt, block, amount, 'collision');
  ball.hits++;
  if (tool(g, 'echo') && ++g.echoCount % 3 === 0) damage(g, rt, block, 1, 'echo');
  if (tool(g, 'bore') && block.hits > 0 && !ball.pierce) {
    ball.pierce = true;
    const body = rt.bodies.get(ball.id);
    if (body) {
      const speed = Math.max(1, Math.hypot(body.velocity.x, body.velocity.y));
      const nx = body.velocity.x / speed,
        ny = body.velocity.y / speed;
      Body.setPosition(body, { x: body.position.x + nx * 24, y: body.position.y + ny * 24 });
      Body.setVelocity(body, { x: body.velocity.x * 1.12, y: body.velocity.y * 1.12 });
    }
  } else ball.pierce = false;
  if (tool(g, 'rime')) block.slow = Math.max(block.slow, 90);
}

function damage(g: GameState, rt: Runtime, b: BlockState, n: number, source: string) {
  if (!b.alive || n <= 0) return;
  b.hp -= n;
  b.hits++;
  if (b.hp > 0) return;
  b.alive = false;
  g.destroyed++;
  awardBreak(g, b.crystal + (tool(g, 'recycler') ? 1 : 0));
  Composite.remove(rt.engine.world, rt.blocks.get(b.id)!);
  rt.blocks.delete(b.id);
  if (b.core) {
    g.coreBroken = true;
    note(g, 'Core casing fractured. The planet opens below.');
  }
  if (b.kind === 'volatile') {
    const radius = tool(g, 'fuse') ? 115 : 76;
    for (const other of g.blocks.filter(
      (x) => x.alive && Math.hypot(x.x - b.x, x.y - b.y) < radius,
    ))
      damage(g, rt, other, 2, 'volatile');
  }
  if (b.kind === 'splitter') {
    for (const side of [-1, 1]) {
      const child: BlockState = {
        id: `${b.id}s${side}`,
        x: b.x + side * 19,
        y: b.y + 24,
        hp: 1,
        kind: 'glass',
        crystal: 1,
        alive: true,
        slow: 0,
        hits: 0,
      };
      g.blocks.push(child);
      const body = rectangleFor(child);
      rt.blocks.set(child.id, body);
      World.add(rt.engine.world, body);
    }
  }
  collapse(g, rt);
  note(g, `${source} breaks ${b.kind} ore.`);
}

function awardBreak(g: GameState, base: number) {
  g.combo++;
  g.bestCombo = Math.max(g.bestCombo, g.combo);
  const multiplier = comboMultiplier(g.combo);
  // Fracture worlds pay a little more for making a chain, while pressure worlds
  // reward the more dangerous full-power release below.
  const modifier = g.stageModifier === 'fracture' && g.combo >= 3 ? 1.25 : 1;
  const overdriveYield = g.overdrive ? 2 : 1;
  g.lastGain = Math.max(1, Math.round(base * multiplier * modifier * overdriveYield));
  g.crystals += g.lastGain;
  g.dailyScore += g.lastGain * 20;
}

/** Unanchored shelves fall only after their physical support is cut; uses @nullbound/core TopologyGraph. */
function collapse(g: GameState, rt: Runtime) {
  const unsupported = new Set(findUnsupportedBlockIds(g.blocks));
  if (unsupported.size === 0) return;
  for (const b of g.blocks) {
    if (b.alive && unsupported.has(b.id)) {
      b.alive = false;
      g.destroyed++;
      awardBreak(g, Math.max(1, b.crystal - 1));
      Composite.remove(rt.engine.world, rt.blocks.get(b.id)!);
      rt.blocks.delete(b.id);
      contactListener(g)?.({ id: b.id, kind: 'collapse', x: b.x, y: b.y });
      note(g, 'An unsupported shelf shears into the shaft.');
    }
  }
}

export function aim(g: GameState, targetX: number, targetY: number) {
  if (g.status !== 'aim') return { angle: 0, power: 0, preview: { x: launchX, y: launchY } };
  const dx = targetX - launchX,
    dy = targetY - launchY,
    mag = Math.max(1, Math.hypot(dx, dy));
  return {
    angle: Math.atan2(dy, dx),
    power: Math.max(7, Math.min(13, mag / 32)),
    preview: { x: launchX + (dx / mag) * 110, y: launchY + (dy / mag) * 110 },
  };
}

export function launch(g: GameState, angle: number, power: number, overdriveRequested = false) {
  return launchInternal(g, angle, power, overdriveRequested, true);
}

function launchInternal(
  g: GameState,
  angle: number,
  power: number,
  overdriveRequested: boolean,
  recordInHost: boolean,
) {
  hydrateDepth(g);
  if (g.status !== 'aim' || g.volley <= 0) return false;
  const rt = runtimes.get(g) ?? (build(g), runtimes.get(g)!);
  const overdrive = overdriveRequested && g.volley > 1;
  const count = tool(g, 'scatter') ? 2 : 1;
  const survivingBalls = g.balls.filter((ball) => ball.alive).slice(-16);
  const spawnedBalls: BallState[] = [...survivingBalls];
  let nextId = g.nextId;

  for (let i = 0; i < count; i++) {
    const spread = count === 1 ? 0 : i ? 0.09 : -0.09,
      last = g.volley === 1 && i === count - 1,
      radius = last && tool(g, 'comet') ? 12 : 8,
      id = nextId++,
      body = Bodies.circle(launchX, launchY, radius, {
        restitution: 0.96,
        frictionAir: 0.002,
        label: `ball:${id}`,
        plugin: { meta: { type: 'ball', id } satisfies BodyMeta },
      });
    Body.setVelocity(body, {
      x: Math.cos(angle + spread) * power,
      y: Math.sin(angle + spread) * power,
    });
    World.add(rt.engine.world, body);
    rt.bodies.set(id, body);
    spawnedBalls.push({
      id,
      x: launchX,
      y: launchY,
      vx: body.velocity.x,
      vy: body.velocity.y,
      radius,
      damage: (last && tool(g, 'comet') ? 3 : 2) + (overdrive ? 2 : 0),
      alive: true,
      hits: 0,
      pierce: false,
      phase: tool(g, 'phase'),
      recalled: false,
      born: g.ticks,
    });
  }

  if (recordInHost) {
    const host = hostFor(g);
    syncHostIfDiverged(g, host);
    host.dispatch({
      type: 'LAUNCH',
      payload: { angle, power, overdrive, balls: spawnedBalls },
    });
    syncFromHost(g, host);
  } else {
    g.balls = spawnedBalls;
    g.nextId = nextId;
    g.combo = 0;
    g.lastGain = 0;
    g.overdrive = overdrive;
    g.volley -= overdrive ? 2 : 1;
    g.shots++;
    g.status = 'flight';
  }
  return true;
}

export function step(g: GameState, frames = 1) {
  return stepInternal(g, frames, true);
}

function stepInternal(g: GameState, frames: number, recordInHost: boolean) {
  hydrateDepth(g);
  const rt = runtimes.get(g) ?? (build(g), runtimes.get(g)!);
  let stepped = false;

  for (let f = 0; f < Math.min(1200, Math.max(0, frames)); f++) {
    if (g.status !== 'flight') break;
    stepped = true;
    g.ticks++;
    for (const block of g.blocks) if (block.slow > 0) block.slow--;
    for (const ball of g.balls.filter((x) => x.alive)) {
      const body = rt.bodies.get(ball.id);
      if (!body) continue;
      for (const knot of g.blocks.filter((b) => b.alive && b.kind === 'gravity' && b.slow === 0)) {
        const dx = knot.x - body.position.x,
          dy = knot.y - body.position.y,
          d = Math.max(40, Math.hypot(dx, dy));
        Body.applyForce(body, body.position, { x: (dx / d) * 0.00008, y: (dy / d) * 0.00008 });
      }
      if (tool(g, 'magnet')) {
        const ore = g.blocks
          .filter((b) => b.alive && (b.kind === 'ore' || b.kind === 'glass'))
          .sort(
            (a, b) =>
              Math.hypot(a.x - body.position.x, a.y - body.position.y) -
              Math.hypot(b.x - body.position.x, b.y - body.position.y),
          )[0];
        if (ore) {
          const pull = Vector.normalise({ x: ore.x - body.position.x, y: ore.y - body.position.y });
          Body.applyForce(body, body.position, { x: pull.x * 0.000035, y: pull.y * 0.000035 });
        }
      }
      if (
        body.position.y > height + 30 ||
        g.ticks - ball.born > 180 ||
        (Math.hypot(body.velocity.x, body.velocity.y) < 0.12 && g.ticks > 20)
      ) {
        ball.alive = false;
        Composite.remove(rt.engine.world, body);
        rt.bodies.delete(ball.id);
      } else {
        ball.x = body.position.x;
        ball.y = body.position.y;
        ball.vx = body.velocity.x;
        ball.vy = body.velocity.y;
      }
    }
    Engine.update(rt.engine, 1000 / 60);
    if (g.coreBroken) {
      g.status = 'won';
      if (g.mode === 'campaign') {
        g.unlocked = Math.max(g.unlocked, Math.min(63, g.sector + 1));
        g.bestShots[g.sector] = g.bestShots[g.sector]
          ? Math.min(g.bestShots[g.sector], g.shots)
          : g.shots;
      }
      g.stageBonus = g.volley * (1 + Math.floor(g.bestCombo / 3));
      if (g.stageModifier === 'pressure' && g.overdrive) g.stageBonus += 2;
      g.bank += g.crystals + g.stageBonus;
      note(g, `Sector core reached. Spare volleys bank ${g.stageBonus} bonus ore.`);
      break;
    }
    if (!g.balls.some((b) => b.alive)) {
      if (g.volley > 0) {
        g.status = 'aim';
        note(g, 'Volley returned. Adjust the angle or recall early.');
      } else {
        g.status = 'lost';
        note(g, 'Pressure closed before the core was exposed.');
      }
    }
  }

  if (stepped && recordInHost) {
    const host = hostFor(g);
    const observation: PhysicsObservation = {
      ticks: g.ticks,
      blocks: g.blocks,
      balls: g.balls,
      status: g.status,
      destroyed: g.destroyed,
      coreBroken: g.coreBroken,
      crystals: g.crystals,
      bank: g.bank,
      dailyScore: g.dailyScore,
      combo: g.combo,
      bestCombo: g.bestCombo,
      lastGain: g.lastGain,
      stageBonus: g.stageBonus,
      echoCount: g.echoCount,
      unlocked: g.unlocked,
      bestShots: g.bestShots,
      log: g.log,
    };
    host.dispatch({ type: 'STEP', payload: { observation } });
    syncFromHost(g, host);
  }

  return g;
}

export function recall(g: GameState) {
  hydrateDepth(g);
  if (g.status !== 'flight' || !tool(g, 'tether') || g.recallUsed) return false;
  const rt = runtimes.get(g);
  if (!rt) return false;
  const host = hostFor(g);
  syncHostIfDiverged(g, host);
  const res = host.dispatch({ type: 'RECALL', payload: {} });
  if (res.events.length === 0) return false;
  for (const ball of g.balls.filter((b) => b.alive)) {
    const body = rt.bodies.get(ball.id);
    if (body) {
      Composite.remove(rt.engine.world, body);
      rt.bodies.delete(ball.id);
    }
  }
  syncFromHost(g, host);
  return true;
}

export function selectTool(g: GameState, id: ToolId) {
  const host = hostFor(g);
  syncHostIfDiverged(g, host);
  const res = host.dispatch({ type: 'SELECT_TOOL', payload: { id } });
  if (res.events.length === 0) return false;
  syncFromHost(g, host);
  return true;
}

export function buyTool(g: GameState, id: ToolId) {
  const host = hostFor(g);
  syncHostIfDiverged(g, host);
  const res = host.dispatch({ type: 'BUY_TOOL', payload: { id } });
  if (res.events.length === 0) return false;
  syncFromHost(g, host);
  return true;
}

export function upgrade(g: GameState, id: ToolId) {
  const host = hostFor(g);
  syncHostIfDiverged(g, host);
  const res = host.dispatch({ type: 'UPGRADE_TOOL', payload: { id } });
  if (res.events.length === 0) return false;
  syncFromHost(g, host);
  return true;
}

export function draft(g: GameState, id: ToolId) {
  const host = hostFor(g);
  syncHostIfDiverged(g, host);
  const res = host.dispatch({ type: 'DRAFT_TOOL', payload: { id } });
  if (res.events.length === 0) return false;
  syncFromHost(g, host);
  return true;
}

export function nextSector(g: GameState) {
  if (g.status !== 'won') return false;
  if (g.mode === 'campaign' && g.sector + 1 >= 64) {
    g.status = 'won';
    return false;
  }
  const host = hostFor(g);
  syncHostIfDiverged(g, host);
  const res = host.dispatch({ type: 'NEXT_SECTOR', payload: {} });
  if (res.events.length === 0) return false;
  runtimes.delete(g);
  syncFromHost(g, host);
  build(g);
  return true;
}

export function rebuild(g: GameState) {
  hydrateDepth(g);
  const host = hostFor(g);
  host.dispatch({ type: 'HYDRATE', payload: { game: g } });
  syncFromHost(g, host);
  build(g);
  for (const ball of g.balls.filter((b) => b.alive)) {
    const rt = runtimes.get(g)!,
      body = Bodies.circle(ball.x, ball.y, ball.radius, {
        restitution: 0.96,
        frictionAir: 0.002,
        label: `ball:${ball.id}`,
        plugin: { meta: { type: 'ball', id: ball.id } satisfies BodyMeta },
      });
    Body.setVelocity(body, { x: ball.vx, y: ball.vy });
    World.add(rt.engine.world, body);
    rt.bodies.set(ball.id, body);
  }
  return g;
}

/** Cloned fixed-step rollouts choose a legal release angle; the planner never edits blocks. */
/** Finds one legal release from the current physical state without changing it. */
export function nextAngle(g: GameState) {
  if (g.status !== 'aim' || g.volley <= 0) return undefined;
  let best: { angle: number; power: number; score: number } | undefined;
  // Shelf support makes narrow bank shots meaningful, so sample a denser legal
  // release fan instead of relying on the old collapse shortcut.
  for (let i = 0; i < 61; i++) {
    const trial = JSON.parse(JSON.stringify(g)) as GameState;
    hydrateDepth(trial);
    build(trial);
    for (const ball of trial.balls.filter((b) => b.alive)) {
      const rt = runtimes.get(trial)!,
        body = Bodies.circle(ball.x, ball.y, ball.radius, {
          restitution: 0.96,
          frictionAir: 0.002,
          label: `ball:${ball.id}`,
          plugin: { meta: { type: 'ball', id: ball.id } satisfies BodyMeta },
        });
      Body.setVelocity(body, { x: ball.vx, y: ball.vy });
      World.add(rt.engine.world, body);
      rt.bodies.set(ball.id, body);
    }
    const angle = -Math.PI * 0.94 + (Math.PI * 0.88 * i) / 60;
    launchInternal(trial, angle, 13, false, false);
    for (let f = 0; f < 10 && trial.status === 'flight'; f++) stepInternal(trial, 24, false);
    const core = trial.blocks.find((b) => b.core)!;
    const score =
      (trial.coreBroken ? 1e6 : 0) +
      (g.blocks.filter((b) => b.alive).length - trial.blocks.filter((b) => b.alive).length) * 100 +
      (core.hp < g.blocks.find((b) => b.core)!.hp ? 400 : 0) +
      trial.destroyed;
    if (!best || score > best.score) best = { angle, power: 13, score };
  }
  return best;
}

/** Cloned fixed-step rollouts choose a legal release angle; the planner never edits blocks. */
export function angleSearch(g: GameState, max = 200000) {
  let turns = 0;
  while (!['won', 'lost'].includes(g.status) && turns++ < max) {
    if (g.status === 'flight') {
      step(g, 24);
      continue;
    }
    const best = nextAngle(g);
    if (!best) break;
    launch(g, best.angle, best.power);
  }
  return g;
}

/** Deterministic smoke-playthrough: it aims at the exposed core, never removes blocks. */
export function policy(g: GameState, max = 200000) {
  let turns = 0;
  while (!['won', 'lost'].includes(g.status) && turns++ < max) {
    if (g.status === 'aim') {
      const target =
        g.blocks.find((b) => b.alive && b.core) ??
        g.blocks
          .filter((b) => b.alive)
          .sort((a, b) => a.y - b.y || Math.abs(a.x - launchX) - Math.abs(b.x - launchX))[0];
      if (!target) break;
      const a = aim(g, target.x, target.y);
      launch(g, a.angle, a.power);
    } else step(g, 24);
  }
  return g;
}
