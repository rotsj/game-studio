import type { GameState } from './game';
import type { Contact } from './contacts';
import { TOOLS, type BlockKind } from './content';
import { buildSupportTopology } from './sim/kernel';

export const materialKinds: BlockKind[] = [
  'ore',
  'armor',
  'anchor',
  'glass',
  'splitter',
  'volatile',
  'gravity',
];
const TAU = Math.PI * 2;
const azure = '#29adff',
  cream = '#fff1e8',
  magma = '#ff6b2b';
const origin = { x: 210, y: 648 };
type Point = { x: number; y: number };
type Options = {
  time: number;
  reducedMotion: boolean;
  contrast: boolean;
  onboarding: boolean;
  pressed: boolean;
  overdrive: boolean;
  power: number;
  angle: number;
};
const load = (name: string) => {
  const img = new Image();
  img.src = './geology/' + name;
  return img;
};
const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;
const heart = load('heart.webp'),
  nozzle = load('launcher.webp'),
  probe = load('probe.webp');
const shards = load('shards.webp'),
  wakes = load('wakes.webp'),
  marks = load('trajectory.svg'),
  gears = load('gear.webp');
let index = -1,
  wall: HTMLImageElement,
  terrain: HTMLImageElement;
export function prepareStratum(next: number) {
  if (index === next) return;
  index = next;
  wall = load('shaft-' + index + '.webp');
  terrain = load('mineral-' + index + '.webp');
}
prepareStratum(0);
export const titleArt = () =>
  '<img src="./geology/cutaway.webp" alt="A cutaway of Cinder Shelf reveals its molten heart and folded mineral strata." width="1100" height="680">';

type Chip = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  kind: number;
  size: number;
  spin: number;
  life: number;
};
type Label = { id?: string; x: number; y: number; value: number; born: number };
type Effects = {
  chips: Chip[];
  head: number;
  labels: Label[];
  launch: number;
  bank: number;
  bankFrom: Point;
};
const memories = new WeakMap<GameState, Effects>();
function effects(g: GameState) {
  let memory = memories.get(g);
  if (!memory) {
    memory = { chips: [], head: 0, labels: [], launch: -1000, bank: -1000, bankFrom: origin };
    memories.set(g, memory);
  }
  return memory;
}
export function flashLaunch(g: GameState, now: number) {
  effects(g).launch = now;
}
export function bankOre(g: GameState, now: number) {
  const mem = effects(g);
  mem.bank = now;
  mem.bankFrom = g.blocks.find((b) => b.core) ?? origin;
}
export function impact(g: GameState, ev: Contact, now: number, reduced: boolean) {
  const mem = effects(g);
  const number = ev.kind === 'collapse' ? 7 : ev.kind === 'wall' ? 3 : 6;
  if (!reduced) {
    for (let i = 0; i < number; i++) {
      const n = mem.head++,
        phase = n * 2.39996 + g.ticks;
      const chip = mem.chips[n % 160] ?? (mem.chips[n % 160] = {} as Chip);
      Object.assign(chip, {
        x: ev.x,
        y: ev.y,
        vx: Math.cos(phase) * (18 + 7 * i),
        vy: Math.sin(phase) * (18 + 8 * i) - 17,
        born: now + (ev.kind === 'collapse' ? 120 : 0),
        kind:
          ev.kind === 'glass' || ev.kind === 'splitter'
            ? 1
            : ev.kind === 'volatile'
              ? 2
              : ev.kind === 'collapse'
                ? 3
                : 0,
        size: 5 + i,
        spin: phase,
        life: ev.kind === 'collapse' ? 550 : 320,
      });
    }
  }
  if (ev.damage) {
    let label = mem.labels.find((l) => l.id === ev.id && now - l.born < 160);
    if (!label) {
      if (mem.labels.length >= 6) mem.labels.shift();
      label = { id: ev.id, x: ev.x, y: ev.y, value: 0, born: now };
      mem.labels.push(label);
    }
    label.born = now;
    label.value += ev.damage;
  }
}

// Sample the free flight up to its first contact. Drag, module pull, ball spread
// and friction use the launcher's fixed-step units; the preview has no Matter bodies.
function sampledPath(g: GameState, angle: number, power: number, radius: number) {
  let { x, y } = origin,
    vx = Math.cos(angle) * power,
    vy = Math.sin(angle) * power;
  const points: Point[] = [origin];
  const solids = g.blocks.filter((b) => b.alive),
    knots = solids.filter((b) => b.kind === 'gravity' && !b.slow);
  const magnet =
    g.tool === 'magnet' ? solids.filter((b) => b.kind === 'ore' || b.kind === 'glass') : [];
  // Matter creates an even-sided regular polygon for its Bodies.circle model.
  const sides = Math.ceil(Math.max(10, radius) / 2) * 2;
  const mass = 0.001 * 0.5 * sides * radius * radius * Math.sin(TAU / sides);
  const scale = (1000 / 60) ** 2 / mass;
  for (let f = 1; f <= 180; f++) {
    let fx = 0,
      fy = 0;
    for (const k of knots) {
      const dx = k.x - x,
        dy = k.y - y,
        d = Math.max(40, Math.hypot(dx, dy));
      fx += (dx / d) * 0.00008;
      fy += (dy / d) * 0.00008;
    }
    if (magnet.length) {
      let nearest = magnet[0],
        distance = Infinity;
      for (const b of magnet) {
        const d = Math.hypot(b.x - x, b.y - y);
        if (d < distance) {
          distance = d;
          nearest = b;
        }
      }
      if (distance) {
        fx += ((nearest.x - x) / distance) * 0.000035;
        fy += ((nearest.y - y) / distance) * 0.000035;
      }
    }
    vx = vx * 0.998 + fx * scale;
    vy = vy * 0.998 + fy * scale;
    // Subsamples locate the point on the edge between simulation samples.
    for (let part = 1; part <= 3; part++) {
      x += vx / 3;
      y += vy / 3;
      const hit = solids.some((b) => {
        const dx = Math.max(0, Math.abs(b.x - x) - 17),
          dy = Math.max(0, Math.abs(b.y - y) - 17);
        return dx * dx + dy * dy <= radius * radius;
      });
      if (hit || x < 10 + radius || x > 410 - radius || y < 10 + radius || y > 700) {
        points.push({ x, y });
        return points;
      }
    }
    if (f % 3 === 0) points.push({ x, y });
  }
  return points;
}
let prediction:
  | {
      game: GameState;
      sector: number;
      ticks: number;
      angle: number;
      power: number;
      tool: string;
      paths: Point[][];
    }
  | undefined;
function trajectories(g: GameState, angle: number, power: number) {
  if (
    !prediction ||
    prediction.game !== g ||
    prediction.sector !== g.sector ||
    prediction.ticks !== g.ticks ||
    prediction.angle !== angle ||
    prediction.power !== power ||
    prediction.tool !== g.tool
  ) {
    const paths = (g.tool === 'scatter' ? [-0.09, 0.09] : [0]).map((spread) =>
      sampledPath(g, angle + spread, power, g.volley === 1 && g.tool === 'comet' ? 12 : 8),
    );
    prediction = { game: g, sector: g.sector, ticks: g.ticks, angle, power, tool: g.tool, paths };
  }
  return prediction.paths;
}
function line(ctx: CanvasRenderingContext2D, path: Point[]) {
  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
  ctx.stroke();
}
function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}
function drawEffects(x: CanvasRenderingContext2D, g: GameState, opts: Options) {
  const mem = effects(g),
    now = opts.time,
    core = g.blocks.find((b) => b.core);
  if (!opts.reducedMotion) {
    for (const chip of mem.chips) {
      const age = (now - chip.born) / chip.life;
      if (age < 0 || age > 1 || !ready(shards)) continue;
      x.save();
      x.globalAlpha = 1 - age;
      const cx = chip.x + chip.vx * age,
        cy = chip.y + chip.vy * age + 36 * age * age;
      x.translate(cx, cy);
      x.rotate(chip.spin + age * 2);
      x.drawImage(
        shards,
        chip.kind * 64,
        0,
        64,
        64,
        -chip.size / 2,
        -chip.size / 2,
        chip.size,
        chip.size,
      );
      x.restore();
    }
    const progress = (now - mem.bank) / 220;
    if (progress >= 0 && progress < 1) {
      for (let i = 0; i < 8; i++) {
        const p = Math.min(1, progress * (1 + i * 0.1)),
          arc = Math.sin(p * Math.PI) * i * 3;
        circle(
          x,
          mem.bankFrom.x * (1 - p) + 370 * p + arc,
          mem.bankFrom.y * (1 - p) + 15 * p,
          2.4,
          cream,
        );
      }
    }
  }
  for (const label of mem.labels) {
    const age = (now - label.born) / 600;
    if (age < 0 || age > 1) continue;
    let px = Math.max(18, Math.min(402, label.x + 22)),
      py = label.y - 15 - (opts.reducedMotion ? 0 : age * 9);
    if (core && Math.abs(px - core.x) < 35 && Math.abs(py - core.y) < 28)
      px = core.x + (core.x > 340 ? -38 : 38);
    x.save();
    x.globalAlpha = Math.min(1, (1 - age) * 3);
    x.font = 'bold 14px "Space Mono",monospace';
    x.textAlign = 'center';
    x.lineWidth = 4;
    x.strokeStyle = '#1a1118';
    x.strokeText('−' + label.value, px, py);
    x.fillStyle = cream;
    x.fillText('−' + label.value, px, py);
    x.restore();
  }
}
// The compositor retains the stationary rock plane while the transparent
// foreground advances at the physical body's display position. An intact
// plate remains ready for an immediate retry after a long, damaged volley.
function makePlane() {
  const element = document.createElement('canvas');
  element.className = 'shaft-layer';
  element.setAttribute('aria-hidden', 'true');
  return element;
}
const intactPlane = makePlane(),
  cutPlane = makePlane();
let plateKey = '',
  openingKey = '',
  plateGame: GameState | undefined;
function drawShelf(canvas: CanvasRenderingContext2D, g: GameState, o: Options) {
  const scale = canvas.canvas.width / 420;
  const hits = g.blocks.reduce((sum, b) => sum + b.hits, 0);
  const intact = hits === 0 && g.destroyed === 0;
  const plate = intact ? intactPlane : cutPlane;
  const key = [
    scale,
    g.sector,
    ready(wall),
    ready(terrain),
    document.fonts.status,
    o.contrast,
    g.destroyed,
    hits,
  ].join('/');
  if (plateGame !== g || key !== plateKey) {
    plateGame = g;
    plateKey = key;
    // Include actual saved geometry. A restored v1 field can differ from its
    // stratum's default arrangement.
    const stamp = intact
      ? key +
        g.blocks.map((b) => [b.id, b.x, b.y, b.hp, b.kind, b.alive, !!b.core].join(',')).join('|')
      : '';
    if (!intact || openingKey !== stamp) {
      if (intact) openingKey = stamp;
      if (plate.width !== canvas.canvas.width || plate.height !== canvas.canvas.height) {
        plate.width = canvas.canvas.width;
        plate.height = canvas.canvas.height;
      }
      const x = plate.getContext('2d', { alpha: false })!;
      x.setTransform(scale, 0, 0, canvas.canvas.height / 700, 0, 0);
      x.fillStyle = '#1a1118';
      x.fillRect(0, 0, 420, 700);
      if (ready(wall)) x.drawImage(wall, 0, 0, 420, 700);
      const live = g.blocks.filter((b) => b.alive);
      const core = live.find((b) => b.core);
      if (core) {
        const glow = x.createRadialGradient(core.x, core.y, 2, core.x, core.y, 71);
        glow.addColorStop(0, 'rgba(255,118,48,.48)');
        glow.addColorStop(0.38, 'rgba(255,111,43,.12)');
        glow.addColorStop(1, 'rgba(255,98,35,0)');
        x.fillStyle = glow;
        x.fillRect(core.x - 71, core.y - 71, 142, 142);
        if (ready(terrain)) x.drawImage(terrain, 0, 0, 128, 128, core.x - 17, core.y - 17, 34, 34);
        x.strokeStyle = magma;
        x.lineWidth = 1.2;
        x.strokeRect(core.x - 16.5, core.y - 16.5, 33, 33);
      }
      const graph = buildSupportTopology(live);
      const positions = new Map(live.map((b) => [b.id, b]));
      x.lineCap = 'butt';
      for (const edge of graph.edges ?? []) {
        const a = positions.get(edge.fromNodeId),
          b = positions.get(edge.toNodeId);
        if (!a || !b) continue;
        x.lineWidth = 7;
        x.strokeStyle = 'rgba(56,74,79,.78)';
        line(x, [a, b]);
        x.lineWidth = 2;
        x.strokeStyle = 'rgba(12,21,30,.9)';
        line(x, [a, b]);
      }
      for (const b of live) {
        const bx = b.x,
          by = b.y;
        if (b.core) continue;
        const kind = materialKinds.indexOf(b.kind),
          variant = (b.id.charCodeAt(b.id.length - 1) + Math.floor(bx)) % 2;
        const stage = Math.min(2, b.hits);
        if (ready(terrain))
          x.drawImage(
            terrain,
            (kind * 2 + variant) * 128,
            stage * 128,
            128,
            128,
            bx - 17.5,
            by - 17.5,
            35,
            35,
          );
        else {
          x.fillStyle = cream;
          x.fillRect(bx - 16, by - 16, 32, 32);
        }
        if (o.contrast) {
          x.strokeStyle = cream;
          x.strokeRect(bx - 17, by - 17, 34, 34);
        }
        if (b.kind === 'ore' || b.hits || o.contrast) {
          x.fillStyle = 'rgba(12,21,28,.88)';
          x.fillRect(bx + 1, by + 5, 15, 12);
          x.fillStyle = cream;
          x.font = 'bold 10px "Space Mono",monospace';
          x.textAlign = 'center';
          x.fillText(String(b.hp), bx + 8, by + 15);
        }
      }
    }
  }
  if (plate.parentElement !== canvas.canvas.parentElement) {
    canvas.canvas.parentElement?.querySelector('.shaft-layer')?.remove();
    canvas.canvas.after(plate);
  }
  canvas.clearRect(0, 0, 420, 700);
}
export function drawCavern(x: CanvasRenderingContext2D, g: GameState, o: Options) {
  prepareStratum(g.spec.planet);
  drawShelf(x, g, o);
  const slot = TOOLS.findIndex((tool) => tool.id === g.tool);
  const time = o.reducedMotion ? 0 : o.time,
    core = g.blocks.find((b) => b.alive && b.core);
  if (core) {
    const max = g.spec.blocks.find((a) => a.core)?.hp ?? 3;
    const state = Math.min(2, Math.floor((1 - core.hp / max) * 3));
    const size = 31 + Math.sin(time / 460) * 1.4;
    if (ready(heart))
      x.drawImage(
        heart,
        Math.max(0, state) * 512,
        0,
        512,
        512,
        core.x - size / 2,
        core.y - size / 2,
        size,
        size,
      );
    else circle(x, core.x, core.y, 17, magma);
    if (state > 0 && !o.reducedMotion && ready(wakes)) {
      x.save();
      x.globalAlpha = 0.4 + 0.15 * Math.sin(time / 320);
      x.drawImage(wakes, 256, 0, 128, 64, core.x - 26, core.y - 34 + Math.sin(time / 460), 52, 26);
      x.restore();
    }
    x.strokeStyle = o.contrast ? cream : magma;
    x.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      x.beginPath();
      x.arc(core.x, core.y, 24, (i * Math.PI) / 2 + 0.24, (i * Math.PI) / 2 + 0.98);
      x.stroke();
    }
  }
  if (g.status === 'aim') {
    const paths = trajectories(g, o.angle, o.power);
    for (const path of paths) {
      x.save();
      x.lineCap = 'round';
      x.lineWidth = o.contrast ? 3 : 2;
      x.strokeStyle = o.overdrive ? magma : azure;
      x.setLineDash([3, 5]);
      x.lineDashOffset = o.reducedMotion ? 0 : -time / 90;
      line(x, path);
      x.restore();
      const p = path[path.length - 1];
      if (ready(marks))
        x.drawImage(marks, (o.overdrive ? 12 : slot) * 64, 0, 64, 64, p.x - 12, p.y - 12, 24, 24);
      if (o.onboarding && !o.pressed) {
        x.textAlign = 'left';
        x.font = 'bold 12px Barlow,sans-serif';
        x.fillStyle = cream;
        x.fillText('Aim & release', Math.min(p.x + 29, 310), p.y + 3);
      }
    }
  }
  for (const b of g.balls) {
    if (!b.alive) continue;
    if (!o.reducedMotion && ready(wakes)) {
      const length = Math.min(64, Math.hypot(b.vx, b.vy) * 3.5);
      x.save();
      x.translate(b.x, b.y);
      x.rotate(Math.atan2(b.vy, b.vx));
      x.drawImage(
        wakes,
        g.overdrive ? 128 : 0,
        0,
        128,
        64,
        -length,
        -b.radius,
        length,
        b.radius * 2,
      );
      x.restore();
    }
    if (ready(probe))
      x.drawImage(probe, b.x - b.radius, b.y - b.radius, 2 * b.radius, 2 * b.radius);
    else circle(x, b.x, b.y, b.radius, cream);
  }
  drawEffects(x, g, o);
  x.save();
  x.translate(origin.x, origin.y);
  x.strokeStyle = 'rgba(172,208,215,.56)';
  x.lineWidth = 1;
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * (1.08 + i * 0.084);
    line(x, [
      { x: Math.cos(a) * 37, y: Math.sin(a) * 37 },
      { x: Math.cos(a) * (i % 5 ? 40 : 43), y: Math.sin(a) * (i % 5 ? 40 : 43) },
    ]);
  }
  x.rotate(o.angle + Math.PI / 2);
  if (ready(nozzle)) x.drawImage(nozzle, -24, -35, 48, 54);
  else circle(x, 0, 0, 12, cream);
  if (!o.reducedMotion && o.time - effects(g).launch < 60) {
    x.fillStyle = o.overdrive ? magma : cream;
    x.beginPath();
    x.moveTo(-5, -28);
    x.lineTo(0, o.overdrive ? -56 : -43);
    x.lineTo(6, -28);
    x.fill();
  }
  x.restore();
  // Only the equipped module occupies the launcher's identification plate.
  if (ready(gears)) {
    x.drawImage(gears, slot * 96, 0, 96, 96, origin.x - 8, origin.y + 17, 16, 16);
  }
}
