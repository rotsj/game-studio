import {
  blockedSlots,
  pathX,
  position,
  rangeFor,
  routeFor,
  type Contact,
  type Garden,
  type Lamp,
} from './rules';

export const asset = (name: string) => './nocturne/' + name;
export const kinds = ['scout', 'tank', 'fast', 'shade', 'armored'] as const;
export type Rect = { x: number; y: number; w: number; h: number };
export type Frame = { frame: Rect };
export type SceneArt = {
  ground: HTMLCanvasElement;
  foliage: HTMLCanvasElement;
  top: HTMLCanvasElement;
  bottom: HTMLCanvasElement;
  specimens: HTMLImageElement;
  effects: HTMLImageElement;
  marks: HTMLImageElement[];
  pathMark: HTMLImageElement;
  exit: HTMLImageElement;
  socket: HTMLImageElement;
  range: HTMLImageElement;
  mask: HTMLImageElement;
  frames: Record<string, Frame>;
};
export const image = async (name: string) => {
  const img = new Image();
  img.src = asset(name);
  await img.decode();
  return img;
};
// Keep only the display-density plane once the full press plate has decoded.
async function plane(name: string, width: number, height: number) {
  const source = await image(name);
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  const ctx = surface.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return surface;
}
let common: Promise<Omit<SceneArt, 'ground' | 'foliage' | 'pathMark'>> | undefined;
export async function sceneArt(garden: number): Promise<SceneArt> {
  const route = routeFor(garden);
  common ??= Promise.all([
    image('specimens-64.webp'),
    image('effects.webp'),
    Promise.all(kinds.map((k) => image(k + '-mark.svg'))),
    fetch(asset('specimens.json'))
      .then((r) => r.json())
      .then((j) => j.frames as Record<string, Frame>),
    plane('foliage-canopy.webp', 1024, 192),
    plane('foliage-bloom.webp', 1024, 192),
    image('path-exit.svg'),
    image('socket.svg'),
    image('range.svg'),
    image('light-mask.webp'),
  ]).then(([specimens, effects, marks, frames, top, bottom, exit, socket, range, mask]) => ({
    specimens,
    effects,
    marks,
    frames,
    top,
    bottom,
    exit,
    socket,
    range,
    mask,
  }));
  const [shared, ground, foliage, pathMark] = await Promise.all([
    common,
    plane(route + '.avif', 1024, 768),
    plane('foliage-' + (garden % 4) + '.webp', 1024, 192),
    image('path-' + ['entry', 'turn', 'bend', 'fork'][garden % 4] + '.svg'),
  ]);
  return { ...shared, ground, foliage, pathMark };
}
export function boardGeometry(width: number, height: number) {
  const st = getComputedStyle(document.documentElement);
  const safeTop = parseFloat(st.scrollPaddingTop) || 0,
    safeBottom = parseFloat(st.scrollPaddingBottom) || 0;
  const desktop = matchMedia('(min-width:900px)').matches;
  const compact = height < 700;
  const top = (desktop ? 108 : compact ? 88 : 132) + safeTop;
  const dock = document.querySelector<HTMLElement>('.dock-area');
  const occupied = dock?.getBoundingClientRect().height ?? (compact ? 173 : 260);
  const bottom = desktop ? 45 + safeBottom : occupied + 22;
  const left = width * (desktop ? 0.065 : 0.075);
  return { left, top, width: width - 2 * left, height: Math.max(145, height - top - bottom) };
}
export type Geometry = ReturnType<typeof boardGeometry>;
export function frameBox(geo: Geometry) {
  const x = geo.left * 0.22,
    y = geo.top - 11;
  return { x, y, w: geo.width + 2 * (geo.left - x), h: geo.height + 24 };
}
export function point(geo: Geometry, x: number, y: number) {
  return { x: geo.left + (x * geo.width) / 4, y: geo.top + (y * geo.height) / 5 };
}
const ink = '#e6d5aa';
function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
  stroke?: string,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
export function scenery(canvas: HTMLCanvasElement, g: Garden, geo: Geometry, art: SceneArt) {
  const c = canvas.getContext('2d')!,
    { x, y, w, h } = frameBox(geo);
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.drawImage(art.ground, x, y, w, h);
  c.lineWidth = 1;
  c.strokeStyle = '#a89d73';
  c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  c.strokeStyle = '#527b71';
  c.strokeRect(x + 4, y + 4, w - 8, h - 8);
  c.save();
  c.beginPath();
  c.rect(x + 5, y + 5, w - 10, h - 10);
  c.clip();
  const route = routeFor(g.garden);
  const branches = route === 'split' ? [0, 1] : route === 'crosswind' ? [0, 2, 4] : [0];
  for (const id of branches) {
    c.beginPath();
    for (let i = 0; i <= 100; i++) {
      const t = i / 20,
        p = point(geo, pathX(g.garden, t, id), t);
      if (i) c.lineTo(p.x, p.y);
      else c.moveTo(p.x, p.y);
    }
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const width = Math.min(27, geo.width * 0.052);
    for (const [color, line] of [
      ['#0c2527', width + 4],
      ['#72938a', width + 1],
      ['#345959', width],
      ['#486a64', width - 6],
    ] as const) {
      c.strokeStyle = color;
      c.lineWidth = line;
      c.stroke();
    }
    c.setLineDash([2, 8]);
    c.strokeStyle = '#c2bd93';
    c.lineWidth = 1.5;
    c.stroke();
    c.setLineDash([]);
    for (const t of [0.33, 2.4, 4.52]) {
      const p = point(geo, pathX(g.garden, t, id), t);
      c.fillStyle = '#b8c5a5';
      c.beginPath();
      c.moveTo(p.x - 3, p.y - 2);
      c.lineTo(p.x, p.y + 2);
      c.lineTo(p.x + 3, p.y - 2);
      c.strokeStyle = '#d5cfab';
      c.lineWidth = 1.4;
      c.stroke();
    }
  }
  const ent = point(geo, pathX(g.garden, 0), 0),
    end = point(geo, pathX(g.garden, 5), 5);
  for (const [p, mark] of [
    [ent, art.pathMark],
    [end, art.exit],
  ] as const) {
    const center = p === ent ? p.y + 3 : p.y - 3;
    ellipse(c, p.x, center, 12, 10, '#233c37', '#b5b28a');
    c.drawImage(mark, p.x - 7, center - 7, 14, 14);
    c.font = '600 8px ui-sans-serif, sans-serif';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillStyle = '#132c29';
    c.fillRect(p.x + 14, center - 6, 32, 12);
    c.fillStyle = '#e4d7b0';
    c.fillText(p === ent ? 'ENTRY' : 'GLASS', p.x + 16, center);
  }
  const blocked = blockedSlots(g.garden);
  for (let i = 0; i < 16; i++) {
    const s = position(i),
      p = point(geo, s.x, s.y);
    const r = Math.max(11, Math.min(17, geo.width * 0.044));
    ellipse(c, p.x, p.y + 2, r, r * 0.79, '#0c2528', '#45665f');
    ellipse(c, p.x, p.y, r, r * 0.79, blocked.includes(i) ? '#243a35' : '#254a43', '#b7b08c');
    if (blocked.includes(i)) {
      c.strokeStyle = '#899b86';
      c.beginPath();
      c.moveTo(p.x - 4, p.y - 3);
      c.lineTo(p.x + 4, p.y + 3);
      c.moveTo(p.x + 4, p.y - 3);
      c.lineTo(p.x - 4, p.y + 3);
      c.stroke();
    } else {
      c.drawImage(art.socket, p.x - r, p.y - r * 0.79, r * 2, r * 1.58);
      c.font = '600 9px ui-sans-serif, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = ink;
      c.fillText(String(i + 1).padStart(2, '0'), p.x, p.y + 0.5);
    }
  }
  c.globalAlpha = 0.64;
  c.drawImage(art.foliage, x, y + h * 0.7, w, h * 0.3);
  c.drawImage(art.top, x, y, w, h * 0.16);
  c.drawImage(art.bottom, x, y + h * 0.92, w, h * 0.08);
  c.restore();
}
export function baseLamp(kind: Lamp['kind'], slot: number): Lamp {
  return {
    kind,
    slot,
    level: 1,
    branch: kind === 'amber' ? 'wide' : kind === 'moon' ? 'pull' : 'beam',
  };
}
export function lightLayer(
  canvas: HTMLCanvasElement,
  g: Garden,
  geo: Geometry,
  selected: number,
  preview: Lamp['kind'] | undefined,
  art: SceneArt,
) {
  const c = canvas.getContext('2d')!,
    box = frameBox(geo);
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.save();
  c.beginPath();
  c.rect(box.x + 6, box.y + 6, box.w - 12, box.h - 12);
  c.clip();
  const lamp =
    g.lamps.find((l) => l.slot === selected) ?? (preview ? baseLamp(preview, selected) : undefined);
  if (lamp && g.status === 'build' && selected >= 0) {
    const s = position(selected),
      p = point(geo, s.x, s.y),
      r = rangeFor(lamp),
      rx = (r.x * geo.width) / 4,
      ry = (r.y * geo.height) / 5;
    c.lineWidth = 1.2;
    c.setLineDash([4, 5]);
    c.strokeStyle = '#d3c28dcc';
    c.fillStyle = '#ead48b0e';
    c.beginPath();
    if (lamp.kind === 'prism') c.rect(p.x - rx, p.y - ry, 2 * rx, 2 * ry);
    else c.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.setLineDash([]);
    c.drawImage(art.range, p.x - 24, p.y - 24, 48, 48);
  }
  for (const l of g.lamps) {
    const s = position(l.slot),
      p = point(geo, s.x, s.y),
      color = l.kind === 'amber' ? '224,164,76' : l.kind === 'moon' ? '159,214,220' : '214,132,205';
    const range = rangeFor(l);
    c.save();
    c.translate(p.x, p.y);
    c.scale((range.x * geo.width) / 4, (range.y * geo.height) / 5);
    const halo = c.createRadialGradient(0, 0, 0, 0, 0, l.kind === 'prism' ? 1.42 : 1);
    halo.addColorStop(0, 'rgba(' + color + ',.36)');
    halo.addColorStop(0.38, 'rgba(' + color + ',.11)');
    halo.addColorStop(1, 'rgba(' + color + ',0)');
    c.fillStyle = halo;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  c.restore();
}

export type Token = {
  sheet: HTMLImageElement;
  frame: Rect;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  alpha: number;
};
type Pulse = {
  kind: 'pollen' | 'leak' | 'glow';
  x: number;
  y: number;
  at: number;
  duration: number;
};
export class GardenActors {
  readonly pool: Token[] = [];
  count = 0;
  private previous: Garden['moths'] = [];
  private steppedAt = -10;
  step(g: Garden, now: number) {
    this.previous = g.moths;
    this.steppedAt = now;
  }
  private hits: Contact[] = [];
  private hitTime = -10;
  private pulses: Pulse[] = [];
  private plant?: { slot: number; at: number; removed?: Lamp };
  action(slot: number, now: number, removed?: Lamp) {
    this.plant = { slot, at: now, removed };
  }
  contacts(items: Contact[], now: number) {
    this.hits = items;
    this.hitTime = now;
  }
  pulse(kind: Pulse['kind'], x: number, y: number, now: number, duration = 0.32) {
    if (this.pulses.length >= 32) this.pulses.shift();
    this.pulses.push({ kind, x, y, at: now, duration });
  }
  update(
    g: Garden,
    geo: Geometry,
    art: SceneArt,
    slot: number,
    preview: Lamp['kind'] | undefined,
    t: number,
    reduced: boolean,
  ) {
    this.count = 0;
    const add = (
      sheet: HTMLImageElement,
      frame: Rect,
      x: number,
      y: number,
      width: number,
      height = width,
      angle = 0,
      alpha = 1,
    ) => {
      if (sheet === art.specimens && sheet.naturalWidth === 512)
        frame = { x: frame.x / 2, y: frame.y / 2, w: frame.w / 2, h: frame.h / 2 };
      const i = this.count++;
      const token =
        this.pool[i] ?? (this.pool[i] = { sheet, frame, x, y, width, height, angle, alpha });
      Object.assign(token, { sheet, frame, x, y, width, height, angle, alpha });
    };
    const effect = (name: string, n: number) => {
      const index = ['beam', 'pollen', 'glow', 'leak'].indexOf(name) * 32 + (n % 32);
      return { x: (index % 8) * 64, y: Math.floor(index / 8) * 64, w: 64, h: 64 };
    };
    const size = Math.max(49, Math.min(74, geo.width * 0.181));
    const contacts = t - this.hitTime < 0.085 ? this.hits : [];
    const seen = new Set<number>();
    for (const hit of contacts) {
      if (seen.has(hit.slot)) continue;
      seen.add(hit.slot);
      const s = position(hit.slot),
        source = point(geo, s.x, s.y),
        target = point(geo, hit.x, hit.y),
        dx = target.x - source.x,
        dy = target.y - source.y;
      if (hit.kind === 'moon')
        add(art.effects, effect('glow', Math.floor(t * 22)), target.x, target.y, 49, 49, 0, 0.8);
      else {
        const angle = Math.atan2(dy, dx),
          w = Math.hypot(dx, dy) * 1.12;
        add(
          art.effects,
          effect('beam', Math.floor(t * 26)),
          source.x + dx * 0.5,
          source.y + dy * 0.5,
          w,
          hit.kind === 'amber' ? 22 : 12,
          angle,
        );
        if (hit.kind === 'prism')
          add(
            art.effects,
            effect('beam', 0),
            source.x + dx * 0.5,
            source.y + dy * 0.5 + 2,
            w,
            8,
            angle,
            0.65,
          );
      }
    }
    const drawLamp = (l: Lamp, ghost = false, removed = false) => {
      const s = position(l.slot),
        p = point(geo, s.x, s.y),
        active = seen.has(l.slot);
      let h = size,
        opacity = ghost ? 0.56 : 1;
      if (!reduced && this.plant?.slot === l.slot) {
        const f = Math.min(1, (t - this.plant.at) / (removed ? 0.12 : 0.16));
        h *= removed ? 1 - 0.3 * f : 0.74 + 0.26 * f;
        if (removed) opacity *= 1 - f;
      }
      const frame = active ? 4 + (Math.floor(t * 18) % 4) : reduced ? 0 : Math.floor(t * 4) % 4;
      add(
        art.specimens,
        art.frames[[l.kind, l.branch, l.level, frame].join('/')].frame,
        p.x,
        p.y - 3,
        h,
        h,
        0,
        opacity,
      );
    };
    for (const lamp of g.lamps) drawLamp(lamp);
    if (this.plant?.removed && t - this.plant.at < 0.12) drawLamp(this.plant.removed, false, true);
    if (g.status === 'build' && preview && slot >= 0 && !g.lamps.some((l) => l.slot === slot))
      drawLamp(baseLamp(preview, slot), true);
    for (const m of g.moths) {
      if (m.y < 0) continue;
      const from = this.previous.find((previous) => previous.id === m.id);
      const mix = reduced || !from ? 1 : Math.min(1, Math.max(0, (t - this.steppedAt) / 0.05));
      const x = from ? from.x + (m.x - from.x) * mix : m.x,
        y = from ? from.y + (m.y - from.y) * mix : m.y;
      const p = point(geo, x, y),
        hit = contacts.find((h) => h.target === m.id),
        frame = reduced ? 0 : Math.floor(t * 10 + m.id) % 8;
      const state = hit ? 'hit' : g.risk ? 'elite' : 'fly',
        scale = m.kind === 'tank' || m.kind === 'armored' ? 1.04 : m.kind === 'fast' ? 0.74 : 0.89;
      add(
        art.specimens,
        art.frames[[m.kind, state, frame].join('/')].frame,
        p.x,
        p.y,
        size * scale,
        size * scale,
        Math.PI,
      );
      const mark = art.marks[kinds.indexOf(m.kind)];
      add(
        mark,
        { x: 0, y: 0, w: 24, h: 24 },
        p.x,
        p.y + (hit?.resisted ? -1 : 1) * size * 0.3,
        hit?.resisted ? 16 : 11,
      );
    }
    this.pulses = this.pulses.filter((e) => t - e.at < e.duration);
    for (const e of this.pulses) {
      if (reduced && e.kind === 'pollen') continue;
      const p = point(geo, e.x, e.y),
        f = Math.max(0, (t - e.at) / e.duration);
      add(
        art.effects,
        effect(e.kind, reduced ? 8 : Math.floor(f * 31)),
        p.x,
        p.y,
        size * 1.3,
        size * 1.3,
        0,
        1 - f,
      );
    }
  }
}
