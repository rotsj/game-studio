import Matter from 'matter-js';
import {
  SECTORS,
  TOOLS,
  type LayoutBlock,
  type SectorSpec,
  type ToolId,
  sectorFor,
} from './content';

const { Engine, World, Bodies, Body, Events, Composite, Vector } = Matter;
export type Mode = 'campaign' | 'endless' | 'daily';
export type BlockState = LayoutBlock & { alive: boolean; slow: number; hits: number };
export type BallState = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  alive: boolean;
  hits: number;
  pierce: boolean;
  phase: boolean;
  recalled: boolean;
  born: number;
};
export type GameState = {
  version: 1;
  mode: Mode;
  seed: number;
  sector: number;
  unlocked: number;
  bestShots: number[];
  spec: SectorSpec;
  blocks: BlockState[];
  balls: BallState[];
  crystals: number;
  bank: number;
  volley: number;
  volleyMax: number;
  tool: ToolId;
  owned: ToolId[];
  upgrades: Record<ToolId, number>;
  status: 'aim' | 'flight' | 'won' | 'lost' | 'draft';
  ticks: number;
  shots: number;
  destroyed: number;
  coreBroken: boolean;
  log: string[];
  dailyScore: number;
  nextId: number;
  recallUsed: boolean;
  echoCount: number;
  /** The current destruction chain, reset by every released volley. */
  combo: number;
  bestCombo: number;
  /** Crystal yield from the most recently destroyed block, including its chain bonus. */
  lastGain: number;
  /** Banked on a clear from spare volleys and the best chain. */
  stageBonus: number;
  /** An explicitly armed release costs one extra volley when one is available. */
  overdrive: boolean;
  /** A visible, authored world condition for the current sector. */
  stageModifier: 'quiet' | 'fracture' | 'pressure';
};
type BodyMeta = { type: 'ball'; id: number } | { type: 'block'; id: string } | { type: 'wall' };
type Runtime = {
  engine: Matter.Engine;
  bodies: Map<number, Matter.Body>;
  blocks: Map<string, Matter.Body>;
  seen: Map<string, number>;
  wallBounces: number;
};
const runtimes = new WeakMap<GameState, Runtime>();
const width = 420,
  height = 700,
  launchX = 210,
  launchY = 648;
const finite = (n: unknown, min = -1e6, max = 1e6): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
const note = (g: GameState, text: string) => {
  g.log = [text, ...g.log].slice(0, 5);
};
/** A rig carries one active module; Drill is the permanent starter bit. */
const tool = (g: GameState, id: ToolId) => id === 'drill' || g.tool === id;
const modifierFor = (sector: number): GameState['stageModifier'] =>
  ['quiet', 'fracture', 'pressure'][
    Math.floor(Math.max(0, sector) / 8) % 3
  ] as GameState['stageModifier'];
export const stageModifier = (g: Pick<GameState, 'stageModifier'>) => g.stageModifier;
/** The next break in a chain pays this many times its base crystal value. */
export const comboMultiplier = (combo: number) => 1 + Math.floor(Math.max(0, combo - 1) / 3) * 0.25;

/** Makes old v1 saves usable without throwing away a player's campaign. */
export function hydrateDepth(g: GameState): GameState {
  g.combo = Number.isInteger(g.combo) && g.combo >= 0 ? g.combo : 0;
  g.bestCombo = Number.isInteger(g.bestCombo) && g.bestCombo >= 0 ? g.bestCombo : g.combo;
  g.lastGain = finite(g.lastGain, 0, 9999) ? g.lastGain : 0;
  g.stageBonus = finite(g.stageBonus, 0, 9999) ? g.stageBonus : 0;
  g.overdrive = typeof g.overdrive === 'boolean' ? g.overdrive : false;
  g.stageModifier = ['quiet', 'fracture', 'pressure'].includes(g.stageModifier)
    ? g.stageModifier
    : modifierFor(g.sector);
  return g;
}

export function createGame(seed = 101, mode: Mode = 'campaign', sector = 0): GameState {
  const actual = mode === 'daily' ? Math.floor(seed) : seed;
  const spec =
    mode === 'campaign'
      ? SECTORS[Math.max(0, Math.min(63, sector))]
      : sectorFor(Math.max(0, sector), actual);
  const g: GameState = {
    version: 1,
    mode,
    seed: actual,
    sector,
    unlocked: 0,
    bestShots: Array(64).fill(0),
    spec,
    blocks: spec.blocks.map((b) => ({ ...b, alive: true, slow: 0, hits: 0 })),
    balls: [],
    crystals: 0,
    bank: 0,
    volley: spec.volley,
    volleyMax: spec.volley,
    tool: 'drill',
    owned: ['drill'],
    upgrades: {
      drill: 0,
      prism: 0,
      scatter: 0,
      bore: 0,
      magnet: 0,
      phase: 0,
      echo: 0,
      fuse: 0,
      tether: 0,
      rime: 0,
      recycler: 0,
      comet: 0,
    },
    status: 'aim',
    ticks: 0,
    shots: 0,
    destroyed: 0,
    coreBroken: false,
    log: ['Drag from the launch cradle. The line is a suggestion, not a guarantee.'],
    dailyScore: 0,
    nextId: 1,
    recallUsed: false,
    echoCount: 0,
    combo: 0,
    bestCombo: 0,
    lastGain: 0,
    stageBonus: 0,
    overdrive: false,
    stageModifier: modifierFor(sector),
  };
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
    for (const pair of event.pairs) collision(g, rt, pair.bodyA, pair.bodyB);
  });
  runtimes.set(g, rt);
}
function blockAt(g: GameState, id: string) {
  return g.blocks.find((b) => b.id === id);
}
function collision(g: GameState, rt: Runtime, a: Matter.Body, b: Matter.Body) {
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
    hitBlock(g, rt, ball, block);
  } else if (ballMeta && (am?.type === 'wall' || bm?.type === 'wall')) {
    rt.wallBounces++;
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
/** Unanchored shelves fall only after their physical support is cut; this is not a direct-hit shortcut. */
function collapse(g: GameState, rt: Runtime) {
  const alive = g.blocks.filter((b) => b.alive),
    anchored = new Set(alive.filter((b) => b.kind === 'anchor' || b.y < 125).map((b) => b.id)),
    queue = [...anchored];
  while (queue.length) {
    const id = queue.shift()!,
      b = alive.find((x) => x.id === id)!;
    for (const o of alive)
      // Authored shelves are laid out 54px apart with up to 8px jitter; a 64px vertical link keeps
      // adjacent rows supported while still requiring a column-aligned route.
      if (!anchored.has(o.id) && Math.abs(o.x - b.x) <= 36 && Math.abs(o.y - b.y) <= 64) {
        anchored.add(o.id);
        queue.push(o.id);
      }
  }
  for (const b of alive)
    if (!anchored.has(b.id) && b.kind !== 'anchor' && !b.core) {
      b.alive = false;
      g.destroyed++;
      awardBreak(g, Math.max(1, b.crystal - 1));
      Composite.remove(rt.engine.world, rt.blocks.get(b.id)!);
      rt.blocks.delete(b.id);
      note(g, 'An unsupported shelf shears into the shaft.');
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
  hydrateDepth(g);
  if (g.status !== 'aim' || g.volley <= 0) return false;
  const rt = runtimes.get(g) ?? (build(g), runtimes.get(g)!);
  const overdrive = overdriveRequested && g.volley > 1;
  const volleyCost = overdrive ? 2 : 1;
  const count = tool(g, 'scatter') ? 2 : 1;
  // Dead bodies are already out of Matter; retaining an unlimited history would
  // make a perfectly valid long campaign save fail its bounded-save validation.
  g.balls = g.balls.filter((ball) => ball.alive).slice(-16);
  g.combo = 0;
  g.lastGain = 0;
  g.overdrive = overdrive;
  for (let i = 0; i < count; i++) {
    const spread = count === 1 ? 0 : i ? 0.09 : -0.09,
      last = g.volley === 1 && i === count - 1,
      radius = last && tool(g, 'comet') ? 12 : 8,
      id = g.nextId++,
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
    g.balls.push({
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
  g.volley -= volleyCost;
  g.shots++;
  g.status = 'flight';
  note(
    g,
    overdrive
      ? 'Overdrive burns a second volley. Make the chain pay for it.'
      : 'Cores released. Watch the support lines, not just the bright blocks.',
  );
  return true;
}
export function step(g: GameState, frames = 1) {
  hydrateDepth(g);
  const rt = runtimes.get(g) ?? (build(g), runtimes.get(g)!);
  for (let f = 0; f < Math.min(1200, Math.max(0, frames)); f++) {
    if (g.status !== 'flight') break;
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
  return g;
}
export function recall(g: GameState) {
  hydrateDepth(g);
  if (g.status !== 'flight' || !tool(g, 'tether') || g.recallUsed) return false;
  const rt = runtimes.get(g);
  if (!rt) return false;
  let returned = 0;
  for (const ball of g.balls.filter((b) => b.alive)) {
    const body = rt.bodies.get(ball.id);
    if (body) {
      Composite.remove(rt.engine.world, body);
      rt.bodies.delete(ball.id);
    }
    ball.alive = false;
    ball.recalled = true;
    returned++;
  }
  if (returned) {
    g.recallUsed = true;
    g.volley = Math.min(g.volleyMax, g.volley + 1);
    g.status = 'aim';
    note(g, 'Tether reels in the stalled cores. One emergency volley is restored.');
  }
  return returned > 0;
}
export function selectTool(g: GameState, id: ToolId) {
  if (!g.owned.includes(id)) return false;
  g.tool = id;
  return true;
}
export function buyTool(g: GameState, id: ToolId) {
  const t = TOOLS.find((x) => x.id === id);
  if (!t || g.owned.includes(id) || g.unlocked < t.unlock || g.bank < t.cost) return false;
  g.bank -= t.cost;
  g.owned.push(id);
  return true;
}
export function upgrade(g: GameState, id: ToolId) {
  if (!g.owned.includes(id) || g.upgrades[id] >= 3) return false;
  const cost = 8 + g.upgrades[id] * 7;
  if (g.bank < cost) return false;
  g.bank -= cost;
  g.upgrades[id]++;
  return true;
}
export function draft(g: GameState, id: ToolId) {
  if (g.status !== 'won' || !g.owned.includes(id)) return false;
  g.tool = id;
  return true;
}
export function nextSector(g: GameState) {
  if (g.status !== 'won') return false;
  const next = g.mode === 'campaign' ? g.sector + 1 : g.sector + 1;
  if (g.mode === 'campaign' && next >= 64) {
    g.status = 'won';
    return false;
  }
  const fresh = createGame(g.seed, g.mode, next);
  fresh.unlocked = g.unlocked;
  fresh.bestShots = [...g.bestShots];
  fresh.bank = g.bank;
  fresh.owned = [...g.owned];
  fresh.upgrades = { ...g.upgrades };
  fresh.tool = g.tool;
  runtimes.delete(g);
  Object.assign(g, fresh);
  build(g);
  return true;
}
export function validGame(v: unknown): v is GameState {
  if (!v || typeof v !== 'object') return false;
  const g = v as GameState;
  const validBlock = (block: BlockState) =>
    typeof block.id === 'string' &&
    ['ore', 'armor', 'anchor', 'glass', 'splitter', 'volatile', 'gravity'].includes(block.kind) &&
    [block.x, block.y, block.hp, block.crystal, block.slow, block.hits].every((n) => finite(n)) &&
    typeof block.alive === 'boolean';
  const validBall = (ball: BallState) =>
    [
      ball.id,
      ball.x,
      ball.y,
      ball.vx,
      ball.vy,
      ball.radius,
      ball.damage,
      ball.hits,
      ball.born,
    ].every((n) => finite(n)) && typeof ball.alive === 'boolean';
  return (
    g.version === 1 &&
    Number.isInteger(g.unlocked) &&
    g.unlocked >= 0 &&
    g.unlocked < 64 &&
    Array.isArray(g.bestShots) &&
    g.bestShots.length === 64 &&
    g.bestShots.every((n) => Number.isInteger(n) && n >= 0 && n < 1000) &&
    ['campaign', 'endless', 'daily'].includes(g.mode) &&
    Number.isInteger(g.seed) &&
    Number.isInteger(g.sector) &&
    g.sector >= 0 &&
    g.sector < 10000 &&
    ['aim', 'flight', 'won', 'lost', 'draft'].includes(g.status) &&
    Array.isArray(g.blocks) &&
    g.blocks.length <= 160 &&
    g.blocks.every(validBlock) &&
    Array.isArray(g.balls) &&
    g.balls.length <= 16 &&
    g.balls.every(validBall) &&
    Array.isArray(g.owned) &&
    g.owned.every((id) => TOOLS.some((t) => t.id === id)) &&
    TOOLS.some((t) => t.id === g.tool) &&
    g.owned.includes(g.tool) &&
    typeof g.upgrades === 'object' &&
    g.upgrades !== null &&
    TOOLS.every((t) => {
      const rank = g.upgrades[t.id];
      return Number.isInteger(rank) && rank >= 0 && rank <= 3;
    }) &&
    finite(g.bank) &&
    finite(g.crystals) &&
    finite(g.volley, 0, 50) &&
    finite(g.volleyMax, 1, 50) &&
    (g.combo === undefined || (Number.isInteger(g.combo) && g.combo >= 0 && g.combo < 1000)) &&
    (g.bestCombo === undefined ||
      (Number.isInteger(g.bestCombo) && g.bestCombo >= 0 && g.bestCombo < 1000)) &&
    (g.lastGain === undefined || finite(g.lastGain, 0, 9999)) &&
    (g.stageBonus === undefined || finite(g.stageBonus, 0, 9999)) &&
    (g.overdrive === undefined || typeof g.overdrive === 'boolean') &&
    (g.stageModifier === undefined || ['quiet', 'fracture', 'pressure'].includes(g.stageModifier))
  );
}
export function rebuild(g: GameState) {
  hydrateDepth(g);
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
    rebuild(trial);
    const angle = -Math.PI * 0.94 + (Math.PI * 0.88 * i) / 60;
    launch(trial, angle, 13);
    for (let f = 0; f < 10 && trial.status === 'flight'; f++) step(trial, 24);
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
