import { blockedSlots, pathX, position, routeFor, type Garden, type Lamp } from './rules';

const ink = '#efe8d8',
  accent = '#7ce0c3',
  alert = '#f4a236',
  surface = '#221c35',
  bg = '#141020';
export type BoardGeometry = { left: number; top: number; width: number; height: number };

export function boardGeometry(width: number, height: number): BoardGeometry {
  const style = typeof document === 'undefined' ? null : getComputedStyle(document.documentElement);
  const safeTop = parseFloat(style?.scrollPaddingTop ?? '') || 0;
  const safeBottom = parseFloat(style?.scrollPaddingBottom ?? '') || 0;
  const left = Math.max(18, width * 0.055);
  const top = (height < 780 ? 144 : 150) + safeTop;
  const bottom = Math.min(245, Math.max(200, height * 0.265)) + safeBottom;
  return { left, top, width: width - left * 2, height: Math.max(220, height - top - bottom) };
}

function point(geometry: BoardGeometry, x: number, y: number) {
  return {
    x: geometry.left + (x / 4) * geometry.width,
    y: geometry.top + (y / 5) * geometry.height,
  };
}
function circle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill?: string,
  stroke?: string,
) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export class Conservatory {
  private canvas = document.createElement('canvas');
  private context = this.canvas.getContext('2d')!;
  private observer?: ResizeObserver;
  private host?: HTMLElement;
  private saved?: {
    g: Garden;
    selected: number;
    preview?: Lamp['kind'];
    time?: number;
    reduced?: boolean;
  };
  private disposed = false;

  async init(host: HTMLElement, g: Garden, selected: number) {
    this.host = host;
    this.canvas.dataset.renderer = 'canvas';
    this.canvas.dataset.ready = 'true';
    host.prepend(this.canvas);
    this.resize();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.draw(g, selected);
  }
  private resize() {
    if (!this.host) return;
    const rect = this.host.getBoundingClientRect(),
      ratio = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(rect.width * ratio));
    this.canvas.height = Math.max(1, Math.round(rect.height * ratio));
    this.canvas.style.width = `${rect.width}px`;
    this.canvas.style.height = `${rect.height}px`;
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (this.saved)
      this.paint(
        this.saved.g,
        this.saved.selected,
        this.saved.preview,
        this.saved.time,
        this.saved.reduced,
      );
  }
  draw(
    g: Garden,
    selected: number,
    preview?: Lamp['kind'],
    time = performance.now() / 1000,
    reduced = false,
  ) {
    if (this.disposed) return;
    this.saved = { g, selected, preview, time, reduced };
    if (!this.canvas.width) this.resize();
    else this.paint(g, selected, preview, time, reduced);
  }
  private paint(g: Garden, selected: number, preview?: Lamp['kind'], time = 0, reduced = false) {
    const ctx = this.context,
      width = this.canvas.clientWidth,
      height = this.canvas.clientHeight,
      geo = boardGeometry(width, height);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(width * 0.5, 100, 5, width * 0.5, 100, width * 0.65);
    glow.addColorStop(0, '#7ce0c326');
    glow.addColorStop(1, '#14102000');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    circle(ctx, width * 0.5, 92, 44, '#efe8d81a', '#7ce0c366');
    circle(ctx, width * 0.5 - 10, 80, 25, ink);
    circle(ctx, width * 0.5 + 1, 71, 24, bg);
    ctx.strokeStyle = '#7ce0c344';
    ctx.lineWidth = 1;
    for (let i = 0; i < 22; i++) {
      const y = 30 + i * 18,
        side = i % 2 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(width / 2 + side * 46, y);
      ctx.quadraticCurveTo(
        width / 2 + side * (64 + (i % 4) * 10),
        y - 15,
        width / 2 + side * (83 + (i % 3) * 8),
        y + 2,
      );
      ctx.stroke();
    }
    // Full-bleed nocturne ground: contours and pools create depth without a board rectangle.
    for (let i = 0; i < 9; i++) {
      const y = geo.top + (i * geo.height) / 8;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(width * 0.26, y - 22, width * 0.68, y + 22, width, y - 8);
      ctx.strokeStyle = i % 2 ? '#7ce0c314' : '#efe8d80b';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    for (let i = 0; i < 18; i++) {
      const x = 12 + ((i * 71) % Math.max(width - 24, 1)),
        y = geo.top + 15 + ((i * 97) % Math.max(geo.height - 25, 1));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(i * 0.77);
      ctx.strokeStyle = i % 4 === 0 ? '#f4a23644' : '#7ce0c333';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 9);
      ctx.quadraticCurveTo(0, -3, 5, -11);
      ctx.moveTo(0, 3);
      ctx.quadraticCurveTo(-8, -2, -9, -9);
      ctx.stroke();
      ctx.restore();
    }
    for (let i = 0; i < 5; i++) {
      const poolX = width * (0.18 + i * 0.17),
        poolY = geo.top + geo.height * (0.24 + (i % 3) * 0.26),
        pool = ctx.createRadialGradient(poolX, poolY, 2, poolX, poolY, 58);
      pool.addColorStop(0, '#7ce0c31e');
      pool.addColorStop(1, '#7ce0c300');
      ctx.fillStyle = pool;
      ctx.fillRect(poolX - 58, poolY - 58, 116, 116);
    }
    for (let side = 0; side < 2; side++)
      for (let i = 0; i < 13; i++) {
        const x = side ? width - 16 - (i % 3) * 6 : 16 + (i % 3) * 6,
          y = geo.top + (i * geo.height) / 12;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((side ? -1 : 1) * (0.4 + i * 0.17));
        ctx.fillStyle = i % 3 ? '#7ce0c31c' : '#f4a23618';
        ctx.beginPath();
        ctx.ellipse(0, 0, 10 + (i % 3) * 2, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    const branches =
      routeFor(g.garden) === 'split' ? [0, 1] : routeFor(g.garden) === 'crosswind' ? [0, 2] : [0];
    for (const route of branches) {
      ctx.beginPath();
      for (let n = 0; n <= 60; n++) {
        const y = n / 12,
          p = point(geo, pathX(g.garden, y, route), y);
        n ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
      }
      ctx.strokeStyle = '#7ce0c326';
      ctx.lineWidth = 17;
      ctx.stroke();
      ctx.strokeStyle = '#efe8d844';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 7]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const gate = point(geo, pathX(g.garden, 4.95), 4.95);
    ctx.save();
    ctx.translate(gate.x, gate.y);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.ellipse(0, -13, 6, 14, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#f4a2361a';
      ctx.strokeStyle = '#f4a23688';
      ctx.lineWidth = 1;
      ctx.fill();
      ctx.stroke();
    }
    circle(ctx, 0, 0, 6, alert, ink);
    ctx.restore();
    for (let i = 0; i < 16; i++) {
      const slot = position(i),
        p = point(geo, slot.x, slot.y),
        lamp = g.lamps.find((item) => item.slot === i),
        blocked = blockedSlots(g.garden).includes(i),
        active = i === selected;
      if (blocked) {
        circle(ctx, p.x, p.y, 18, '#14102088', '#efe8d855');
        ctx.beginPath();
        ctx.moveTo(p.x - 8, p.y - 8);
        ctx.lineTo(p.x + 8, p.y + 8);
        ctx.moveTo(p.x + 8, p.y - 8);
        ctx.lineTo(p.x - 8, p.y + 8);
        ctx.strokeStyle = '#efe8d844';
        ctx.stroke();
        continue;
      }
      if (!lamp) {
        const cue = !g.lamps.length && i === selected,
          pulse = cue && !reduced ? 2 + Math.sin(time * 5) * 2 : 0;
        circle(
          ctx,
          p.x,
          p.y,
          14 + pulse,
          cue ? '#f4a23620' : '#14102066',
          cue ? alert : '#7ce0c366',
        );
        ctx.setLineDash([2, 4]);
        circle(ctx, p.x, p.y, 10, undefined, '#efe8d899');
        ctx.setLineDash([]);
      } else this.lamp(ctx, p.x, p.y, lamp.kind, 1, false, lamp.level);
      if (active) {
        circle(ctx, p.x, p.y, 25, undefined, accent);
        ctx.lineWidth = 2;
        if (preview && !lamp) {
          this.range(ctx, p.x, p.y, preview, geo);
          this.lamp(ctx, p.x, p.y, preview, 0.38, true);
        }
      }
    }
    for (const moth of g.moths) {
      if (moth.y < 0) continue;
      const p = point(geo, moth.x, moth.y);
      this.moth(ctx, p.x, p.y, moth.kind, time, reduced);
    }
    if (g.status === 'wave')
      for (const lamp of g.lamps) {
        const slot = position(lamp.slot),
          source = point(geo, slot.x, slot.y);
        for (const moth of g.moths.filter((m) => m.y >= 0)) {
          const target = point(geo, moth.x, moth.y),
            dx = moth.x - slot.x,
            dy = moth.y - slot.y,
            distance = Math.hypot(dx, dy);
          const reaches =
            lamp.kind === 'amber'
              ? distance < (lamp.branch === 'wide' ? 1.6 : 1.15) + lamp.level * 0.08 &&
                moth.kind !== 'shade'
              : lamp.kind === 'moon'
                ? distance < (lamp.branch === 'pull' ? 1.9 : 1.4) + lamp.level * 0.2
                : Math.abs(dx) < (lamp.branch === 'burst' ? 0.8 : 0.5) && Math.abs(dy) < 2.2;
          if (!reaches) continue;
          ctx.strokeStyle = lamp.kind === 'amber' ? '#f4a236aa' : '#7ce0c3aa';
          ctx.lineWidth = lamp.kind === 'prism' ? 2 : 1.2;
          ctx.beginPath();
          ctx.moveTo(source.x, source.y - 7);
          ctx.quadraticCurveTo(
            (source.x + target.x) / 2 + (lamp.kind === 'amber' ? 8 : 0),
            (source.y + target.y) / 2 - 12,
            target.x,
            target.y,
          );
          ctx.stroke();
          break;
        }
      }
  }
  private range(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    kind: Lamp['kind'],
    geo: BoardGeometry,
  ) {
    ctx.strokeStyle = kind === 'amber' ? '#f4a23688' : '#7ce0c388';
    ctx.setLineDash([5, 5]);
    if (kind === 'prism')
      ctx.strokeRect(
        x - geo.width * 0.125,
        y - geo.height * 0.44,
        geo.width * 0.25,
        geo.height * 0.88,
      );
    else {
      ctx.beginPath();
      ctx.ellipse(
        x,
        y,
        geo.width * ((kind === 'moon' ? 2.1 : 1.68) / 4),
        geo.height * ((kind === 'moon' ? 2.1 : 1.68) / 5),
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  private lamp(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    kind: Lamp['kind'],
    alpha: number,
    ghost: boolean,
    level = 1,
  ) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.fillStyle = surface;
    ctx.strokeStyle = '#efe8d877';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, 13);
    ctx.lineTo(16, 13);
    ctx.lineTo(10, 21);
    ctx.lineTo(-10, 21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (kind === 'amber') {
      circle(ctx, 0, -3, 13, alert, ink);
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(5, -3);
      ctx.lineTo(0, 5);
      ctx.lineTo(-5, -3);
      ctx.closePath();
      ctx.fill();
    }
    if (kind === 'moon') {
      circle(ctx, 0, -3, 15, accent, ink);
      circle(ctx, 6, -8, 13, surface);
    }
    if (kind === 'prism') {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.lineTo(15, 8);
      ctx.lineTo(-15, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.fillRect(-2, -11, 4, 15);
    }
    for (let i = 0; i < level; i++) circle(ctx, (i - 1) * 6, 17, 2, ink);
    if (ghost) {
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = ink;
      ctx.setLineDash([2, 3]);
      circle(ctx, 0, 0, 31, undefined, ink);
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
  private moth(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    kind: string,
    time: number,
    reduced: boolean,
  ) {
    const size = kind === 'tank' || kind === 'armored' ? 15 : kind === 'fast' ? 10 : 12,
      flap = reduced ? 0 : Math.sin(time * 15 + x) * 3;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = kind === 'shade' ? '#221c35' : kind === 'armored' ? alert : ink;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * size * 0.55, -flap, size, size * 0.48, side * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    circle(ctx, 0, 2, 3.5, accent);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-size * 0.65, size * 0.78);
    ctx.lineTo(size * 0.65, size * 0.78);
    ctx.stroke();
    ctx.strokeStyle = alert;
    ctx.beginPath();
    ctx.moveTo(-size * 0.65, size * 0.78);
    ctx.lineTo(kind === 'armored' ? size * 0.48 : size * 0.2, size * 0.78);
    ctx.stroke();
    ctx.restore();
  }
  dispose() {
    this.disposed = true;
    this.observer?.disconnect();
    this.canvas.remove();
  }
}
