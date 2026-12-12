import type Matter from 'matter-js';
import { config, type CairnPhysics, type Shape } from './rules';

type Dust = { x: number; y: number; born: number; row: number };
export type VisualState = {
  economy: boolean;
  pressing: boolean;
  time: number;
  release: number;
  qualified: number;
  dust: Dust[];
  caption: string;
  captionUntil: number;
  contrast: boolean;
};
type Ctx = CanvasRenderingContext2D;
const shapes: Shape[] = ['slab', 'pillar', 'wedge', 'keystone'];
type Surface = HTMLImageElement | HTMLCanvasElement;
const rocks = new Map<number, Surface>();
let materialVersion = 0;
const rendered = new WeakMap<HTMLCanvasElement, string>();
const ready = (plate: Surface) =>
  plate instanceof HTMLCanvasElement || (plate.complete && plate.naturalWidth > 0);
function litSurface(color: HTMLImageElement, normal: HTMLImageElement) {
  // Bake local relief once. The baked highlights then rotate with the Matter body.
  const side = 256,
    tile = document.createElement('canvas');
  tile.width = tile.height = side;
  const ctx = tile.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(normal, 0, 0, side, side);
  const vectors = ctx.getImageData(0, 0, side, side).data;
  ctx.drawImage(color, 0, 0, side, side);
  const pixels = ctx.getImageData(0, 0, side, side);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const light = (128 - vectors[i]) * 0.26 + (128 - vectors[i + 1]) * 0.34;
    for (let k = 0; k < 3; k++) pixels.data[i + k] += light;
  }
  ctx.putImageData(pixels, 0, 0);
  return tile;
}
const field = (name: string) => {
  const img = new Image();
  img.src = './field/' + name;
  return img;
};
const dust = field('dust.png');
function material(shape: Shape, serial: number) {
  const index = shapes.indexOf(shape) * 4 + (Math.max(0, serial - 1) % 4);
  if (!rocks.has(index)) {
    const color = field('rock-' + index + '.webp'),
      normal = field('normal-' + index + '.webp');
    rocks.set(index, color);
    void Promise.all([color.decode(), normal.decode()])
      .then(() => {
        rocks.set(index, litSurface(color, normal));
        materialVersion++;
      })
      .catch(() => {
        /* The clipped diffuse plate remains usable. */
      });
  }
  return rocks.get(index)!;
}

function trace(ctx: Ctx, body: Matter.Body) {
  ctx.beginPath();
  for (const [i, v] of body.vertices.entries()) {
    if (i === 0) ctx.moveTo(v.x, v.y);
    else ctx.lineTo(v.x, v.y);
  }
  ctx.closePath();
}

function stone(ctx: Ctx, body: Matter.Body, serial: number, footing = false) {
  const dims = body.plugin.dims;
  const texture = material(dims?.shape ?? 'keystone', serial);
  trace(ctx, body);
  ctx.save();
  ctx.clip();
  ctx.translate(body.position.x, body.position.y);
  ctx.rotate(body.angle);
  // Trapezoids extend beyond nominal width and their centroid is offset.
  const cos = Math.cos(body.angle),
    sin = Math.sin(body.angle);
  const local = body.vertices.map((v) => {
    const dx = v.x - body.position.x,
      dy = v.y - body.position.y;
    return { x: cos * dx + sin * dy, y: cos * dy - sin * dx };
  });
  const left = Math.min(...local.map((v) => v.x)),
    right = Math.max(...local.map((v) => v.x));
  const top = Math.min(...local.map((v) => v.y)),
    bottom = Math.max(...local.map((v) => v.y));
  ctx.fillStyle = footing ? '#635e51' : '#a3957e';
  ctx.fillRect(left - 1, top - 1, right - left + 2, bottom - top + 2);
  if (ready(texture)) ctx.drawImage(texture, left - 1, top - 1, right - left + 2, bottom - top + 2);
  const shading = ctx.createLinearGradient(0, top, 0, bottom);
  shading.addColorStop(0, 'rgba(255,235,185,.25)');
  shading.addColorStop(0.24, 'rgba(252,228,193,.05)');
  shading.addColorStop(0.7, 'rgba(39,44,42,.06)');
  shading.addColorStop(1, 'rgba(25,34,32,.48)');
  ctx.fillStyle = shading;
  ctx.fillRect(left - 1, top - 1, right - left + 2, bottom - top + 2);
  ctx.restore();
  trace(ctx, body);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#393d36';
  ctx.stroke();
  for (let i = 0; i < local.length; i++) {
    const a = local[i],
      b = local[(i + 1) % local.length];
    if (b.x - a.x > 2 && a.y <= top + (bottom - top) * 0.48) {
      const v = body.vertices[i],
        w = body.vertices[(i + 1) % local.length];
      ctx.beginPath();
      ctx.moveTo(v.x, v.y + 0.6);
      ctx.lineTo(w.x, w.y + 0.6);
      ctx.strokeStyle = '#e2cfad';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

function label(ctx: Ctx, text: string, x: number, y: number, dark = true) {
  ctx.save();
  ctx.font = '600 12px "Archivo Narrow", sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 14;
  x = Math.max(w / 2 + 3, Math.min(417 - w / 2, x));
  ctx.fillStyle = dark ? '#2b3935' : '#f2e5c8';
  ctx.fillRect(x - w / 2, y - 14, w, 19);
  ctx.fillStyle = dark ? '#fff5dd' : '#2b3935';
  ctx.fillText(text, x, y);
  ctx.restore();
}
function objective(ctx: Ctx, sim: CairnPhysics) {
  ctx.save();
  ctx.strokeStyle = '#ffdc92';
  ctx.fillStyle = 'rgba(220,172,78,.17)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  const obj = sim.state.objective;
  if (obj === 'span' || obj === 'shelter') {
    const [x, y, w, h] = obj === 'span' ? [174, 375, 72, 73] : [192, 395, 36, 37];
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
  } else if (obj === 'offset') {
    const at = sim.state.trial % 2 ? 190 : 230;
    ctx.strokeStyle = '#b7522a';
    ctx.beginPath();
    ctx.moveTo(at, 240);
    ctx.lineTo(at, 449);
    ctx.stroke();
    label(ctx, sim.state.trial % 2 ? '← WEST MARK' : 'EAST MARK →', at, 235);
  }
  ctx.restore();
}
function contactShadow(ctx: Ctx, body: Matter.Body, sim: CairnPhysics) {
  // Project only onto real supports beneath this stone. Clip to the supporting contour.
  for (const support of sim.engine.world.bodies) {
    if (support === body || support.position.y <= body.position.y) continue;
    const min = Math.max(support.bounds.min.x, body.bounds.min.x),
      max = Math.min(support.bounds.max.x, body.bounds.max.x);
    const gap = support.bounds.min.y - body.bounds.max.y;
    if (min >= max || gap > 18 || gap < -10) continue;
    ctx.save();
    trace(ctx, support);
    ctx.clip();
    ctx.fillStyle = 'rgba(24,28,25,' + Math.max(0.06, 0.38 - Math.max(0, gap) * 0.017) + ')';
    ctx.fillRect(min + 2, support.bounds.min.y, max - min, 4);
    ctx.restore();
  }
}

/** Paint the committed final body arrangement onto its journal plaque. */
export function drawResult(canvas: HTMLCanvasElement, sim: CairnPhysics) {
  const bodies = sim.engine.world.bodies;
  const minX = Math.min(...bodies.map((b) => b.bounds.min.x));
  const maxX = Math.max(...bodies.map((b) => b.bounds.max.x));
  const minY = Math.min(...bodies.map((b) => b.bounds.min.y));
  const maxY = Math.max(...bodies.map((b) => b.bounds.max.y));
  const scale = Math.min(230 / (maxX - minX), 105 / (maxY - minY));
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(scale, 0, 0, scale, 125 - ((minX + maxX) * scale) / 2, 112 - maxY * scale);
  for (const body of bodies) stone(ctx, body, body.plugin.simId ?? 2, body.isStatic);
}

export function landscape(
  c: HTMLCanvasElement,
  sim: CairnPhysics,
  aim: number,
  angle: number,
  reduced: boolean,
  vis: VisualState,
) {
  const dpr = Math.min(devicePixelRatio || 1, vis.economy ? 1 : 2),
    w = Math.round(c.clientWidth * dpr),
    h = Math.round(c.clientHeight * dpr);
  if (!w || !h) return;
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const rests = sim.rests;
  // Resting bodies still receive every physics step. Only repaint a pixel-visible change.
  const signature = [
    w,
    h,
    materialVersion,
    Math.round(aim * 10),
    Math.round(angle * 1000),
    vis.pressing,
    vis.contrast,
    sim.state.trial,
    sim.state.stones,
    sim.state.ended,
    vis.time - vis.release < 70,
    ...sim.stones.map((b) =>
      [
        b.plugin.simId,
        Math.round(b.position.x * 8),
        Math.round(b.position.y * 8),
        Math.round(b.angle * 800),
        Math.min(120, Math.floor((rests.get(b.id) ?? 0) / 3) * 3),
      ].join('/'),
    ),
    ...vis.dust.map((p) => Math.floor((vis.time - p.born) / 45)),
  ].join(',');
  if (rendered.get(c) === signature) return;
  rendered.set(c, signature);
  const ctx = c.getContext('2d')!;
  const scale = w / 420,
    logicalH = h / scale;
  const offset = logicalH - 503;
  ctx.setTransform(scale, 0, 0, scale, 0, scale * offset);
  ctx.clearRect(0, -offset, 420, logicalH);
  objective(ctx, sim);
  for (const b of sim.engine.world.bodies.filter((b) => b.isStatic)) {
    // Exposed bedrock extends down from the real, sometimes slanted, plinth.
    const down = (v: Matter.Vector) => v.y * Math.cos(b.angle) - v.x * Math.sin(b.angle);
    const bottom = [...b.vertices]
      .sort((a, c) => down(c) - down(a))
      .slice(0, 2)
      .sort((a, c) => a.x - c.x);
    const [l, r] = bottom;
    const ledge = ctx.createLinearGradient(0, l.y, 0, 500);
    ledge.addColorStop(0, '#646553');
    ledge.addColorStop(1, '#39483d');
    ctx.fillStyle = ledge;
    ctx.beginPath();
    ctx.moveTo(l.x, l.y - 2);
    ctx.lineTo(r.x, r.y - 2);
    ctx.lineTo(r.x - 5, r.y + 21);
    ctx.lineTo(r.x - 16, 504);
    ctx.lineTo(l.x + 17, 505);
    ctx.lineTo(l.x + 8, l.y + 23);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    const tex = material('pillar', 4);
    if (ready(tex)) {
      ctx.globalAlpha = 0.45;
      ctx.drawImage(tex, l.x, l.y - 9, r.x - l.x, 88);
    }
    const width = r.x - l.x;
    for (let j = 0; j < 7; j++) {
      const start = l.x + (width * (j + 0.45)) / 7,
        lean = Math.sin(j * 23 + width) * 15;
      ctx.fillStyle = j % 3 === 0 ? '#34433770' : '#b0a98445';
      ctx.beginPath();
      ctx.moveTo(start, l.y - 2);
      ctx.lineTo(start + lean + 8, l.y + 28);
      ctx.lineTo(start + lean - 3, 510);
      ctx.lineTo(start + lean - 5, l.y + 32);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    stone(ctx, b, 2, true);
  }
  for (const b of sim.stones) stone(ctx, b, b.plugin.simId);
  for (const b of sim.stones) contactShadow(ctx, b, sim);
  const selected = sim.stones.at(-1);
  for (const body of sim.stones) {
    const rest = rests.get(body.id) ?? 0;
    ctx.save();
    if (rest >= 120) {
      ctx.beginPath();
      ctx.moveTo(body.position.x - 4, body.position.y);
      ctx.lineTo(body.position.x - 1, body.position.y + 3);
      ctx.lineTo(body.position.x + 5, body.position.y - 4);
      ctx.lineWidth = 3.7;
      ctx.strokeStyle = '#364337';
      ctx.stroke();
      ctx.lineWidth = 1.7;
      ctx.strokeStyle = '#f9ecc9';
      ctx.stroke();
    } else if (body === selected && rest > 0) {
      const x = body.position.x,
        y = body.bounds.min.y - 12;
      ctx.fillStyle = '#283631';
      ctx.fillRect(x - 16, y, 32, 5);
      ctx.fillStyle = '#f0d093';
      ctx.fillRect(x - 15, y + 1, (30 * rest) / 120, 3);
    } else if (vis.contrast || body === selected) {
      trace(ctx, body);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#ffe2a5';
      ctx.setLineDash([2, 4]);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (sim.state.stones > 0 && !sim.state.ended) {
    const land = sim.landingY(aim, angle);
    const visualY = 76 - Math.min(0, offset);
    const held = sim.preview(aim, visualY, angle);
    const serial = config(sim.state.trial).stones - sim.state.stones + 1;
    const faded = !reduced && vis.time - vis.release < 70;
    ctx.save();
    ctx.globalAlpha = faded ? 0.45 : 1;
    stone(ctx, held, serial);
    ctx.restore();
    // Specimen at the head of the plumb line. Both previews use the actual Matter vertices.
    const lineTop = held.bounds.max.y + 4;
    label(
      ctx,
      held.plugin.dims.shape.toUpperCase() + '   ' + Math.round((angle * 180) / Math.PI) + '°',
      aim,
      held.bounds.min.y - 10,
      vis.pressing,
    );
    ctx.save();
    ctx.setLineDash([1, 5]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = vis.contrast ? '#132725' : 'rgba(34,54,49,.68)';
    ctx.beginPath();
    ctx.moveTo(aim, lineTop);
    ctx.lineTo(aim, land - 4);
    ctx.stroke();
    const ghost = sim.preview(aim, land, angle);
    trace(ctx, ghost);
    ctx.setLineDash([]);
    ctx.strokeStyle = '#24342e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = '#fff0c8';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(aim, land, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#fbecc7';
    ctx.fill();
    ctx.strokeStyle = '#273a36';
    ctx.stroke();
    ctx.restore();
  }
  if (!reduced && dust.complete && dust.naturalWidth) {
    for (const puff of vis.dust) {
      const frame = Math.floor((vis.time - puff.born) / 45);
      if (frame >= 0 && frame < 6)
        ctx.drawImage(dust, 48 * frame, 48 * puff.row, 48, 48, puff.x - 24, puff.y - 33, 48, 48);
    }
  }
}
