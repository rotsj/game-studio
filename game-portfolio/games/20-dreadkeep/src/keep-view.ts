import 'pixi.js/unsafe-eval';
import {
  Application,
  Container,
  Graphics,
  Rectangle,
  RendererType,
  Sprite,
  Texture,
} from 'pixi.js';
import { HERO, TOOL } from './content';
import type { Run } from './rules';
import { FACADES, defaultAppearance, type Appearance } from './wardrobe';
import atlas from '../public/theatre/frames.json';

export const WIDTH = 360,
  HEIGHT = 430;
export type PlacementPreview = { floor: number; x: number; id: string; valid: boolean };
type Cell = { floor: number; x: number };
export function cellPosition(g: Run, floor: number, x: number) {
  const h = 348 / g.stage.floors;
  return { x: 36 + x * 56, y: 396 - floor * h, h };
}

async function texture(name: string) {
  const image = new Image();
  image.src = `./theatre/${name}.webp`;
  await image.decode();
  return Texture.from(image);
}
async function loadTheatre() {
  const [sheet, overflow, frieze, ...halls] = await Promise.all(
    [...atlas.pages, 'frieze', 'hall-0', 'hall-1', 'hall-2', 'hall-3'].map(texture),
  );
  const frames = new Map<string, Texture>();
  for (const [key, n] of Object.entries(atlas.frames)) {
    const cell = n % atlas.capacity;
    frames.set(
      key,
      new Texture({
        source: (n === cell ? sheet : overflow).source,
        frame: new Rectangle(
          (cell % atlas.columns) * atlas.stride + 2,
          Math.floor(cell / atlas.columns) * atlas.stride + 2,
          128,
          128,
        ),
      }),
    );
  }
  return { frames, frieze, halls };
}
let scenery: ReturnType<typeof loadTheatre> | undefined;

// A software GL implementation can claim full support while synchronously
// rasterising the entire stage. Use Pixi's Canvas backend on those drivers.
let preferredBackend: 'webgl' | 'canvas' | undefined;
function backend() {
  if (preferredBackend) return preferredBackend;
  try {
    const probe = document.createElement('canvas');
    const gl =
      probe.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) ??
      probe.getContext('webgl', { failIfMajorPerformanceCaveat: true });
    if (!gl) return (preferredBackend = 'canvas');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const driver = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return (preferredBackend = /swiftshader|llvmpipe|lavapipe|software rasterizer/i.test(driver)
      ? 'canvas'
      : 'webgl');
  } catch {
    return (preferredBackend = 'webgl');
  }
}
export class KeepView {
  private app = new Application();
  private back = new Container();
  private tokens = new Container();
  private overlay = new Graphics();
  private pool: Sprite[] = [];
  private used = 0;
  private presentedAt = 0;
  private expensiveFrames = 0;
  private kit?: Awaited<ReturnType<typeof loadTheatre>>;
  private dead = false;
  private previous: Run | null = null;
  private poses = new Map<number, { kind: 'attack' | 'hit' | 'heal'; until: number }>();
  private stamp = new Map<number, number>();
  private idleKey = '';
  private terminalFrame = false;
  get ready() {
    return Boolean(this.kit && !this.dead);
  }
  private effects: { kind: string; cell: Cell; start: number }[] = [];
  constructor(
    private look: Appearance = defaultAppearance(),
    private still = false,
  ) {}
  async init(
    host: HTMLElement,
    g: Run,
    selected: Cell | null,
    preview: PlacementPreview | null = null,
  ) {
    const renderer = backend();
    const [kit] = await Promise.all([
      (scenery ??= loadTheatre().catch((error) => {
        scenery = undefined;
        throw error;
      })),
      this.app.init({
        width: WIDTH,
        height: HEIGHT,
        background: 0x252031,
        antialias: false,
        resolution: renderer === 'canvas' ? 1 : Math.min(devicePixelRatio, 1.5),
        autoDensity: true,
        autoStart: false,
        preference: renderer === 'canvas' ? ['canvas'] : ['webgl', 'canvas'],
        failIfMajorPerformanceCaveat: true,
      }),
    ]);
    if (this.dead) {
      this.app.destroy(true);
      return;
    }
    this.kit = kit;
    host.prepend(this.app.canvas);
    this.app.canvas.dataset.renderer = 'pixi';
    this.app.canvas.dataset.backend =
      this.app.renderer.type === RendererType.CANVAS ? 'canvas' : 'webgl';
    this.app.stage.addChild(this.back, this.tokens, this.overlay);
    this.buildSet(g);
    this.draw(g, selected, preview);
    this.app.canvas.dataset.ready = 'true';
  }
  private buildSet(g: Run) {
    const skin = FACADES.find((s) => s.id === this.look.facade) ?? FACADES[0];
    const skyline = new Sprite(this.kit!.frieze);
    skyline.width = WIDTH;
    skyline.height = 52;
    this.back.addChild(skyline);
    const iron = new Graphics();
    for (let i = 0; i < g.stage.floors; i++) {
      const p = cellPosition(g, i, 0);
      const band = new Sprite(this.kit!.halls[(i + g.stage.biome) % 4]);
      band.position.set(1, p.y - p.h + 10);
      band.width = 358;
      band.height = p.h;
      this.back.addChild(band);
      if (skin.id !== 'original') {
        iron.rect(1, p.y - p.h + 10, 358, p.h - 5).fill({ color: skin.wall, alpha: 0.15 });
        iron.rect(1, p.y + 4, 358, 3).fill(skin.trim);
      }
      if (i < g.stage.floors - 1) {
        const x = cellPosition(g, i, g.stage.ladder[i]).x;
        const y = p.y - p.h + 5;
        for (const dx of [-5, 5])
          iron
            .moveTo(x + dx, y)
            .lineTo(x + dx, p.y)
            .stroke({ color: 0x352734, width: 3 });
        for (let l = y + 5; l < p.y; l += 9)
          iron
            .moveTo(x - 6, l)
            .lineTo(x + 6, l - 1)
            .stroke({ color: 0xb6a28c, width: 1.75 });
      }
      for (let x = 0; x < 6; x++) {
        const cx = cellPosition(g, i, x).x;
        iron
          .poly([cx - 4, p.y + 3, cx, p.y, cx + 4, p.y + 3, cx, p.y + 6])
          .fill({ color: 0xe9c593, alpha: 0.72 });
        if (g.stage.blocked.some((b) => b.floor === i && b.x === x)) {
          iron
            .poly([
              cx - 17,
              p.y,
              cx - 12,
              p.y - 10,
              cx - 4,
              p.y - 15,
              cx + 2,
              p.y - 9,
              cx + 10,
              p.y - 12,
              cx + 18,
              p.y,
            ])
            .fill(0x756774)
            .stroke({ color: 0x342939, width: 2 });
          iron
            .moveTo(cx - 7, p.y - 11)
            .lineTo(cx + 4, p.y - 1)
            .stroke({ color: 0xe7be96, width: 2 });
        }
      }
    }
    iron.rect(0, 407, 360, 23).fill(0x292333);
    iron.moveTo(0, 408).lineTo(360, 408).stroke({ color: 0xb69372, width: 1.4 });
    for (let x = 0; x <= 360; x += 12)
      iron.poly([x, 417, x + 3, 414, x + 6, 417, x + 3, 420]).fill(0x826b70);
    this.back.addChild(iron);
    this.back.cacheAsTexture({ resolution: this.app.renderer.resolution, antialias: false });
  }
  observe(previous: Run, next: Run, now: number) {
    this.previous = previous;
    for (const f of next.fixtures) {
      const old = previous.fixtures.find((o) => o.uid === f.uid);
      if (!old || old.level !== f.level || f.cool > old.cool + 0.1)
        this.stamp.set(f.uid, now + 120);
    }
    for (const h of next.heroes) {
      const old = previous.heroes.find((o) => o.uid === h.uid);
      if (!old) continue;
      if (h.hp !== old.hp || h.clock > old.clock + 0.2)
        this.poses.set(h.uid, {
          kind: h.hp < old.hp ? 'hit' : h.hp > old.hp ? 'heal' : 'attack',
          until: now + 145,
        });
    }
    if (!this.still && next.stats.kills > previous.stats.kills)
      for (const h of previous.heroes)
        if (!next.heroes.some((live) => live.uid === h.uid))
          this.effects.push({ kind: 'defeat', cell: h, start: now });
    if (previous.phase === 'build' && next.phase === 'wave')
      this.effects.push({
        kind: 'gate',
        cell: { floor: next.stage.entry, x: next.stage.ladder[next.stage.entry] === 5 ? 0 : 5 },
        start: now,
      });
    if (previous.captive !== next.captive)
      this.effects.push({
        kind: 'gate',
        cell: {
          floor: next.captive === 'escaped' ? next.stage.entry : next.stage.floors - 1,
          x: 0,
        },
        start: now,
      });
    for (const f of previous.fixtures)
      if (!next.fixtures.some((o) => o.uid === f.uid))
        this.effects.push({ kind: 'coin', cell: f, start: now });
    this.idleKey = '';
  }
  private piece(key: string, x: number, y: number, w: number, h = w, ax = 0.5, ay = 0.9) {
    const tex = this.kit!.frames.get(key)!;
    let s = this.pool[this.used++];
    if (!s) {
      s = new Sprite(tex);
      this.pool.push(s);
      this.tokens.addChild(s);
    } else {
      s.texture = tex;
      s.visible = true;
    }
    s.position.set(x, y);
    s.anchor.set(ax, ay);
    // Reused hero slots can also become tools or effects. Reset both facing and size.
    s.scale.set(w / tex.orig.width, h / tex.orig.height);
    s.alpha = 1;
    return s;
  }
  private drawTrait(d: Graphics, kind: string, x: number, y: number) {
    const k = HERO[kind];
    if (!k.boss && !k.flying && !k.hidden && !k.healer && !k.engineer && k.armor < 2) return;
    d.circle(x, y, 5.2).fill(0x302437).stroke({ color: 0xe6cbaa, width: 0.8 });
    if (k.boss)
      d.poly([
        x - 3,
        y - 2,
        x - 1,
        y,
        x,
        y - 3,
        x + 1,
        y,
        x + 3,
        y - 2,
        x + 2,
        y + 2,
        x - 2,
        y + 2,
      ]).fill(0xffda85);
    else if (k.healer)
      d.moveTo(x - 3, y)
        .lineTo(x + 3, y)
        .moveTo(x, y - 3)
        .lineTo(x, y + 3)
        .stroke({ color: 0xc2ec99, width: 1.8 });
    else if (k.flying)
      d.poly([x - 4, y - 2, x, y, x + 4, y - 2, x + 2, y + 2, x, y + 1, x - 2, y + 2]).fill(
        0xdcd1f6,
      );
    else if (k.hidden) d.ellipse(x, y, 3.8, 1.8).fill(0xdfbedf).circle(x, y, 1.2).fill(0x332539);
    else if (k.engineer)
      d.moveTo(x - 2.5, y + 2.5)
        .lineTo(x + 1, y - 1)
        .lineTo(x + 0.5, y - 3)
        .moveTo(x + 1, y - 1)
        .lineTo(x + 3, y - 1)
        .stroke({ color: 0xf5c49a, width: 1.6 });
    else d.poly([x - 3, y - 2, x + 3, y - 2, x + 2, y + 1, x, y + 3, x - 2, y + 1]).fill(0xc8d7e5);
  }
  draw(g: Run, selected: Cell | null, preview: PlacementPreview | null = null, blend = 1) {
    if (!this.kit || this.dead) return;
    const now = performance.now(),
      motion = !this.still;
    this.effects = this.effects.filter((e) => now - e.start < 280);
    for (const [id, end] of this.stamp) if (end <= now) this.stamp.delete(id);
    for (const [id, p] of this.poses) if (p.until <= now) this.poses.delete(id);
    if (g.phase !== 'wave' || this.still) {
      const key = [
        g.phase,
        g.time,
        g.fixtures.length,
        g.fear,
        g.recoveries,
        selected?.floor,
        selected?.x,
        preview?.id,
        preview?.floor,
        preview?.x,
        preview?.valid,
      ].join('/');
      if (
        key === this.idleKey &&
        (this.still || (this.effects.length === 0 && this.stamp.size === 0 && this.terminalFrame))
      )
        return;
      this.idleKey = key;
      this.terminalFrame = this.effects.length === 0 && this.stamp.size === 0;
    }
    const d = this.overlay;
    d.clear();
    this.used = 0;
    const gate = cellPosition(g, g.stage.entry, g.stage.ladder[g.stage.entry] === 5 ? 0 : 5);
    const left = gate.x < WIDTH / 2 ? 4 : WIDTH - 17;
    const opening = this.effects.find((e) => e.kind === 'gate' && e.cell.floor === g.stage.entry);
    const depth =
      g.phase === 'build'
        ? 14
        : opening && motion
          ? Math.max(3, 14 - (now - opening.start) / 14)
          : 3;
    d.poly([
      left,
      gate.y,
      left,
      gate.y - 24,
      left + 6,
      gate.y - 29,
      left + 13,
      gate.y - 24,
      left + 13,
      gate.y,
    ])
      .fill(0x282133)
      .stroke({ color: 0xb69b87, width: 1 });
    for (let i = 0; i < 3; i++) {
      const x = left + 2 + i * 4;
      d.poly([
        x,
        gate.y - 22,
        x + 2,
        gate.y - 22,
        x + 2,
        gate.y - 22 + depth,
        x + 1,
        gate.y - 19 + depth,
        x,
        gate.y - 22 + depth,
      ]).fill(0xc5ac87);
    }
    if (selected || preview) {
      const c = preview ?? selected!;
      const p = cellPosition(g, c.floor, c.x);
      const color = preview && !preview.valid ? 0xef8d83 : 0xffd69a;
      d.rect(1, p.y + 3, 358, 3).fill({ color, alpha: 0.54 });
      for (let x = 1; x < 360; x += 12)
        d.moveTo(x, p.y + 6)
          .lineTo(x + 4, p.y + 2)
          .stroke({ color, width: 1 });
      d.roundRect(p.x - 25, p.y - p.h + 12, 50, p.h - 11, 2).stroke({ color, width: 1.4 });
      if (preview) {
        const tool = TOOL[preview.id];
        const range =
          tool.surface === 'manual'
            ? 6
            : tool.range *
              (g.powers.includes('reach') ? 1.35 : 1) *
              (preview.id === 'scythe' && g.branches.scythe === 0 ? 1.5 : 1) *
              (preview.id === 'bombimp' && g.branches.bombimp === 0 ? 2 : 1);
        const l = Math.max(2, p.x - range * 56),
          r = Math.min(358, p.x + range * 56);
        d.rect(l, p.y - p.h + 13, r - l, p.h - 12).fill({ color, alpha: 0.11 });
      }
    }
    const putTool = (id: string, floor: number, x: number, action: boolean) => {
      const p = cellPosition(g, floor, x),
        surf = TOOL[id].surface;
      const size = Math.min(p.h * 0.63, surf === 'minion' ? 48 : 43);
      const top = surf === 'ceiling' || surf === 'wall';
      return this.piece(
        id + (action && motion ? '-action' : '-idle'),
        p.x,
        top ? p.y - p.h + (surf === 'wall' ? p.h * 0.32 : 10) : p.y + 1,
        size,
        size,
        0.5,
        top ? 0.05 : 0.86,
      );
    };
    for (const f of g.fixtures) {
      const p = cellPosition(g, f.floor, f.x),
        s = putTool(f.id, f.floor, f.x, this.stamp.has(f.uid));
      s.alpha = f.jam > 0 ? 0.49 : 1;
      const until = this.stamp.get(f.uid);
      if (until && motion) s.y -= Math.max(0, until - now) / 24;
      if (f.jam > 0 || f.level > 1 || (g.ranks[f.id] ?? 0) > 0 || f.boost > 0) {
        const y = s.y - s.anchor.y * s.height + 4;
        d.circle(p.x + 12, y, 5)
          .fill(0x352636)
          .stroke({ color: f.jam > 0 ? 0xe88d7e : 0xe1bb7d, width: 1 });
        for (let i = 0; i < f.level; i++) d.rect(p.x + 10 + i * 2, y - 2, 1, 4).fill(0xffdd9b);
        for (let i = 0; i < (g.ranks[f.id] ?? 0); i++) {
          const x = p.x + 7 + i * 3;
          d.poly([x, y + 7, x + 1.5, y + 5, x + 3, y + 7, x + 1.5, y + 9]).fill(0xf0c98e);
        }
        if (f.jam > 0)
          d.moveTo(p.x + 8, y + 3)
            .lineTo(p.x + 16, y - 3)
            .stroke({ color: 0xfb9983, width: 2 });
      }
      if (TOOL[f.id].surface === 'minion' && f.hp < f.max) {
        d.rect(p.x - 10, p.y + 1, 20, 2).fill(0x241d2a);
        d.rect(p.x - 10, p.y + 1, (20 * f.hp) / f.max, 2).fill(0xbde295);
      }
    }
    if (preview)
      putTool(preview.id, preview.floor, preview.x, false).alpha = preview.valid ? 0.68 : 0.33;
    if (g.captive === 'safe') {
      const top = cellPosition(g, g.stage.floors - 1, g.stage.ladder[g.stage.floors - 1]);
      this.piece('guest-' + this.look.captive, top.x, top.y, Math.min(49, top.h * 0.82));
      for (let i = 0; i < 2 - g.recoveries; i++)
        d.ellipse(top.x + 12, top.y - 10 - i * 5, 2.4, 3.8).stroke({ color: 0xf2c981, width: 1.6 });
    }
    for (const h of g.heroes) {
      const old = this.previous?.heroes.find((o) => o.uid === h.uid);
      const x = motion && old && old.floor === h.floor ? old.x + (h.x - old.x) * blend : h.x;
      const p = cellPosition(g, h.floor, x);
      const role = HERO[h.kind];
      const y = p.y - (role.flying && h.grounded <= 0 ? 13 : 0);
      const size = Math.min(role.boss ? 62 : 53, p.h * 0.91);
      const pose = this.poses.get(h.uid)?.kind;
      const frame = motion && h.root <= 0 ? Math.floor(g.time * 7 + h.uid) % 4 : 0;
      const state = h.carrier
        ? 'escape'
        : pose === 'hit' || pose === 'attack'
          ? pose
          : 'walk-' + frame;
      const actor = this.piece(h.kind + '-' + state, p.x, y, size, size, 62 / 128, 116 / 128);
      if ((g.stage.ladder[h.floor] === 0) !== h.carrier) actor.scale.x *= -1;
      this.drawTrait(d, h.kind, p.x - 8, y - size + 8);
      if (h.hp < h.max) {
        d.rect(p.x - 10, y - size + 2, 20, 3).fill(0x211c28);
        d.rect(p.x - 10, y - size + 2, 20 * Math.max(0, h.hp / h.max), 2).fill(0xffb886);
      }
      const status =
        pose === 'heal'
          ? 'heal'
          : h.root > 0
            ? 'root'
            : h.slow > 0
              ? 'slow'
              : h.burn > 0
                ? 'burn'
                : h.poison > 0
                  ? 'poison'
                  : null;
      if (status) this.piece('fx-' + status + '-0', p.x + 9, y - 20, 32, 32, 0.5, 0.5);
    }
    if (motion) {
      const shown = new Set<string>();
      for (const f of g.flashes) {
        const key = `${f.floor}/${Math.round(f.x * 6)}/${f.kind}`;
        if (f.age >= 0.33 || shown.has(key)) continue;
        shown.add(key);
        const p = cellPosition(g, f.floor, f.x);
        if (f.age < 0.33)
          this.piece(
            'fx-' + f.kind + '-' + Math.min(2, Math.floor(f.age / 0.11)),
            p.x,
            p.y - 18,
            52,
            52,
            0.5,
            0.5,
          );
      }
      for (const e of this.effects) {
        const p = cellPosition(g, e.cell.floor, e.cell.x);
        this.piece(
          'fx-' + e.kind + '-' + Math.min(2, Math.floor((now - e.start) / 95)),
          p.x,
          p.y - 18,
          54,
          54,
          0.5,
          0.5,
        );
      }
    }
    for (let i = this.used; i < this.pool.length; i++) this.pool[i].visible = false;
    // Keep input coordinates fixed while reducing fill cost on sustained slow frames.
    if (g.phase === 'wave' && this.presentedAt) {
      const elapsed = now - this.presentedAt;
      if (elapsed > 42 && elapsed < 400) this.expensiveFrames++;
      else this.expensiveFrames = Math.max(0, this.expensiveFrames - 1);
      if (this.expensiveFrames >= 12 && this.app.renderer.resolution > 0.8) {
        this.app.renderer.resize(WIDTH, HEIGHT, Math.max(0.8, this.app.renderer.resolution - 0.35));
        this.expensiveFrames = 0;
      }
    }
    this.presentedAt = now;
    this.app.render();
  }
  destroy() {
    this.dead = true;
    if (this.kit) this.app.destroy(true, { children: true });
  }
}
