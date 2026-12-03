// Pixi's strict-CSP adapter replaces generated uniform sync functions before
// renderer initialization; the arcade deliberately disallows unsafe-eval.
import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics } from 'pixi.js';
import { HERO, TOOL } from './content';
import { symbol } from './art';
import type { Run } from './rules';
import { FACADES, CAPTIVES, defaultAppearance, type Appearance } from './wardrobe';

export const WIDTH = 360,
  HEIGHT = 430;

const LUT = {
  bg: 0x130d1c,
  surface: 0x221833,
  ink: 0xeae2f0,
  accent: 0xa855f7,
  alert: 0xef4444,
  bevel: 0x433063,
  shadow: 0x09060e,
} as const;

export type PlacementPreview = {
  floor: number;
  x: number;
  id: string;
  valid: boolean;
};

export function cellPosition(g: Run, floor: number, x: number) {
  const h = 348 / g.stage.floors;
  return { x: 36 + x * 56, y: 396 - floor * h, h };
}

export class KeepView {
  constructor(private look: Appearance = defaultAppearance()) {}
  private app = new Application();
  private scenery = new Graphics();
  private world = new Graphics();
  private tokens = new Container();
  private previewGraphic?: Graphics;
  private previewId = '';
  private sceneryKey = '';
  private disposed = false;
  private images = new Map<number, Graphics>();

  async init(
    host: HTMLElement,
    g: Run,
    selected: { floor: number; x: number } | null,
    preview: PlacementPreview | null = null,
  ) {
    await this.app.init({
      width: WIDTH,
      height: HEIGHT,
      background: LUT.bg,
      antialias: true,
      resolution: Math.min(devicePixelRatio, 2),
      autoDensity: true,
      autoStart: false,
      // iOS can temporarily refuse a WebGL context (for example after returning
      // to a standalone PWA). Pixi's Canvas renderer uses the same scene API,
      // so keep the playable board available instead of failing the whole view.
      preference: ['webgl', 'canvas'],
    });
    if (this.disposed) {
      this.app.destroy(true);
      return;
    }
    host.prepend(this.app.canvas);
    this.app.canvas.dataset.renderer = 'pixi';
    this.app.canvas.dataset.ready = 'true';
    this.app.stage.addChild(this.scenery, this.world, this.tokens);
    this.draw(g, selected, preview);
  }

  draw(
    g: Run,
    selected: { floor: number; x: number } | null,
    preview: PlacementPreview | null = null,
  ) {
    if (this.disposed || !this.app.renderer) return;
    const d = this.world,
      skin = FACADES.find((s) => s.id === this.look.facade) ?? FACADES[0],
      guest = CAPTIVES.find((s) => s.id === this.look.captive) ?? CAPTIVES[0];
    const sceneryKey = `${g.stage.id}:${this.look.facade}`;
    if (this.sceneryKey !== sceneryKey) {
      this.sceneryKey = sceneryKey;
      const s = this.scenery;
      s.clear();
      s.rect(0, 0, WIDTH, HEIGHT).fill(LUT.bg);
      // Necromantic crescent moon & stars
      s.circle(300, 36, 30).fill({ color: LUT.ink, alpha: 0.85 });
      s.circle(313, 29, 24).fill(LUT.bg);
      for (let i = 0; i < 28; i++)
        s.circle((i * 73 + 7) % WIDTH, (i * 31 + 3) % 76, 1.1).fill({
          color: i % 3 === 0 ? LUT.accent : LUT.ink,
          alpha: 0.55,
        });

      // Flanking crypt towers
      const towerColor = this.look.facade === 'original' ? LUT.surface : skin.tower;
      const wallColor = this.look.facade === 'original' ? LUT.surface : skin.wall;
      const trimColor = this.look.facade === 'original' ? LUT.bevel : skin.trim;

      s.poly([8, 425, 8, 37, 25, 22, 42, 37, 42, 425])
        .fill(towerColor)
        .stroke({ color: LUT.shadow, width: 2 });
      s.poly([318, 425, 318, 37, 335, 22, 352, 37, 352, 425])
        .fill(towerColor)
        .stroke({ color: LUT.shadow, width: 2 });
      for (let x = 8; x < 360; x += 22) s.rect(x, 30, 12, 14).fill(trimColor);

      // Main keep stone frame
      s.rect(20, 46, 320, 365).fill(LUT.bg).stroke({ color: LUT.bevel, width: 4 });

      for (let floor = 0; floor < g.stage.floors; floor++) {
        const p = cellPosition(g, floor, 0);
        s.rect(22, p.y - p.h + 8, 316, p.h - 8).fill(
          floor % 2 ? wallColor : LUT.bg + 0x09060e,
        );
        // Ashlar stone blocks
        for (let y = p.y - p.h + 15; y < p.y - 8; y += 20)
          for (let x = 25 + (Math.floor(y / 20) % 2) * 18; x < 333; x += 36)
            s.rect(x, y, 32, 15).stroke({ color: LUT.bevel, width: 1, alpha: 0.32 });

        // Chiseled floor slab
        s.rect(20, p.y + 2, 320, 8).fill(trimColor);
        s.rect(20, p.y + 10, 320, 3).fill(LUT.shadow);
        for (let x = 22; x < 340; x += 28)
          s.moveTo(x, p.y + 3)
            .lineTo(x + 9, p.y + 9)
            .stroke({ color: LUT.ink, width: 1, alpha: 0.2 });

        // Stair / ladder between floors
        const lx = g.stage.ladder[floor] === 5 ? 327 : 31;
        if (floor < g.stage.floors - 1) {
          s.moveTo(lx - 5, p.y)
            .lineTo(lx - 5, p.y - p.h)
            .moveTo(lx + 5, p.y)
            .lineTo(lx + 5, p.y - p.h)
            .stroke({ color: LUT.ink, width: 2, alpha: 0.72 });
          for (let y = p.y - 4; y > p.y - p.h; y -= 10)
            s.moveTo(lx - 5, y)
              .lineTo(lx + 5, y)
              .stroke({ color: LUT.ink, width: 2, alpha: 0.72 });
        }

        // Cell anchors & blocked rubble
        for (let x = 0; x < 6; x++) {
          const c = cellPosition(g, floor, x);
          if (g.stage.blocked.some((b) => b.floor === floor && b.x === x)) {
            s.poly([
              c.x - 16,
              c.y - 3,
              c.x - 4,
              c.y - 16,
              c.x + 12,
              c.y - 7,
              c.x + 21,
              c.y - 2,
            ])
              .fill(LUT.bevel)
              .stroke({ color: LUT.shadow, width: 2 });
            s.moveTo(c.x - 10, c.y - 15)
              .lineTo(c.x + 8, c.y - 2)
              .stroke({ color: LUT.alert, width: 1.5, alpha: 0.65 });
          } else {
            s.rect(c.x - 2, c.y - 6, 4, 4).fill({ color: LUT.bevel, alpha: 0.6 });
          }
        }
      }
    }

    d.clear();

    // Multi-surface killbox synergy highlights
    const cellSurfaces = new Map<string, Set<string>>();
    for (const f of g.fixtures) {
      const key = `${f.floor}:${Math.round(f.x)}`;
      let set = cellSurfaces.get(key);
      if (!set) {
        set = new Set();
        cellSurfaces.set(key, set);
      }
      set.add(TOOL[f.id].surface);
    }
    for (const [key, surfaces] of cellSurfaces) {
      if (surfaces.size >= 2) {
        const [fl, cx] = key.split(':').map(Number);
        const p = cellPosition(g, fl, cx);
        d.rect(p.x - 24, p.y - p.h + 13, 48, p.h - 14).stroke({
          color: LUT.accent,
          width: 1.5,
          alpha: 0.45,
        });
      }
    }

    // Selected cell chiseled frame
    if (selected) {
      const p = cellPosition(g, selected.floor, selected.x);
      d.rect(p.x - 25, p.y - p.h + 13, 50, p.h - 13)
        .fill({ color: LUT.accent, alpha: 0.14 })
        .stroke({ color: LUT.accent, width: 2 });
    }

    // Live placement preview before release
    if (preview && TOOL[preview.id]) {
      const p = cellPosition(g, preview.floor, preview.x);
      const col = preview.valid ? LUT.accent : LUT.alert;
      d.rect(p.x - 25, p.y - p.h + 13, 50, p.h - 13)
        .fill({ color: col, alpha: 0.18 })
        .stroke({ color: col, width: 2 });
      if (!this.previewGraphic || this.previewId !== preview.id) {
        this.previewGraphic?.destroy();
        this.previewGraphic = new Graphics().svg(symbol(preview.id));
        this.previewId = preview.id;
        this.tokens.addChild(this.previewGraphic);
      }
      const surface = TOOL[preview.id].surface;
      this.previewGraphic.visible = true;
      this.previewGraphic.alpha = preview.valid ? 0.72 : 0.35;
      this.previewGraphic.scale.set(surface === 'minion' ? 0.48 : 0.43);
      this.previewGraphic.position.set(
        p.x - 11,
        p.y - (surface === 'ceiling' ? p.h - 12 : surface === 'wall' ? p.h * 0.6 : 25),
      );
    } else if (this.previewGraphic) {
      this.previewGraphic.visible = false;
    }

    // Captive on top floor
    const top = cellPosition(g, g.stage.floors - 1, g.stage.ladder[g.stage.floors - 1]);
    if (g.captive === 'safe') {
      d.roundRect(top.x - 12, top.y - 38, 24, 35, 2)
        .fill(this.look.captive === 'royal' ? LUT.surface : guest.color)
        .stroke({ color: LUT.ink, width: 2 });
      d.circle(top.x, top.y - 29, 6).fill(LUT.ink);
      if (guest.hat === 'star') d.star(top.x, top.y - 50, 5, 9, 4).fill(LUT.accent);
      if (guest.hat === 'feather')
        d.poly([top.x, top.y - 42, top.x + 18, top.y - 60, top.x + 10, top.y - 41]).fill(
          LUT.alert,
        );
      if (guest.hat === 'leaves')
        for (const dx of [-12, 12]) d.ellipse(top.x + dx, top.y - 43, 9, 4).fill(LUT.accent);
      if (guest.hat === 'sun') d.circle(top.x, top.y - 49, 9).stroke({ color: LUT.accent, width: 3 });
      if (guest.hat === 'halo')
        d.ellipse(top.x, top.y - 49, 15, 4).stroke({ color: LUT.ink, width: 3 });
      d.moveTo(top.x - 13, top.y - 42)
        .lineTo(top.x - 8, top.y - 48)
        .lineTo(top.x, top.y - 42)
        .lineTo(top.x + 8, top.y - 48)
        .lineTo(top.x + 13, top.y - 42)
        .stroke({ color: LUT.accent, width: 3 });
    }

    // Fixtures
    const live = new Set(g.fixtures.map((f) => f.uid));
    for (const [uid, graphic] of this.images)
      if (!live.has(uid)) {
        graphic.destroy();
        this.images.delete(uid);
      }
    for (const f of g.fixtures) {
      let graphic = this.images.get(f.uid);
      if (!graphic) {
        graphic = new Graphics().svg(symbol(f.id));
        this.tokens.addChild(graphic);
        this.images.set(f.uid, graphic);
      }
      const p = cellPosition(g, f.floor, f.x),
        surface = TOOL[f.id].surface;
      graphic.scale.set(surface === 'minion' ? 0.48 : 0.43);
      graphic.position.set(
        p.x - 11,
        p.y - (surface === 'ceiling' ? p.h - 12 : surface === 'wall' ? p.h * 0.6 : 25),
      );
      graphic.alpha = f.jam > 0 ? 0.3 : 1;
      const by = graphic.y + 24;
      if (surface === 'minion') {
        d.rect(p.x - 12, by, 24, 3).fill(LUT.shadow);
        d.rect(p.x - 12, by, (24 * f.hp) / f.max, 3).fill(LUT.accent);
      }
      if (f.boost > 0) d.circle(p.x, by - 10, 15).stroke({ color: LUT.accent, width: 1.5 });
      for (let i = 1; i < f.level; i++) d.rect(p.x - 7 + i * 5, by + 4, 3, 3).fill(LUT.ink);
    }

    // Heroes
    for (const h of g.heroes) {
      const p = cellPosition(g, h.floor, h.x),
        k = HERO[h.kind],
        x = p.x,
        y = p.y - (k.flying && h.grounded <= 0 ? 28 : 12),
        s = k.boss ? 1.3 : 1;
      const color = k.color;
      d.ellipse(x, y + 11, 10 * s, 3).fill({ color: LUT.shadow, alpha: 0.65 });
      if (k.flying)
        d.poly([
          x - 5,
          y,
          x - 23,
          y - 9,
          x - 16,
          y + 7,
          x,
          y + 3,
          x + 16,
          y + 7,
          x + 23,
          y - 9,
          x + 5,
          y,
        ]).fill(color);
      d.moveTo(x - 4 * s, y + 5)
        .lineTo(x - 6 * s, y + 11)
        .moveTo(x + 4 * s, y + 5)
        .lineTo(x + 6 * s, y + 11)
        .stroke({ color: LUT.ink, width: 3 });
      d.roundRect(x - 7 * s, y - 5 * s, 14 * s, 13 * s, 2).fill(color);
      d.circle(x, y - 11 * s, 7 * s).fill(k.hidden && h.revealed <= 0 ? LUT.bevel : LUT.ink);
      d.rect(x - 7 * s, y - 16 * s, 14 * s, 6 * s).fill(k.armor ? LUT.bevel : color);
      d.circle(x - 2, y - 11 * s, 1).fill(LUT.shadow);
      d.circle(x + 3, y - 11 * s, 1).fill(LUT.shadow);
      if (k.shield && h.shield)
        d.poly([x + 4, y - 6, x + 15, y - 6, x + 14, y + 5, x + 9, y + 10, x + 4, y + 5])
          .fill(LUT.ink)
          .stroke({ color: LUT.bevel, width: 2 });
      if (k.healer)
        d.moveTo(x - 12, y - 15)
          .lineTo(x - 12, y + 9)
          .moveTo(x - 17, y - 10)
          .lineTo(x - 7, y - 10)
          .stroke({ color: LUT.accent, width: 3 });
      if (k.ranged)
        d.moveTo(x + 10, y - 9)
          .lineTo(x + 10, y + 9)
          .moveTo(x + 5, y)
          .lineTo(x + 18, y)
          .stroke({ color: LUT.ink, width: 2 });
      if (k.engineer) d.circle(x + 12, y - 1, 4).stroke({ color: LUT.ink, width: 3 });
      if (h.carrier) {
        d.circle(x + 11, y - 18, 5).fill(LUT.ink);
        d.circle(x, y, 20).stroke({ color: LUT.alert, width: 2 });
      }
      if (h.hp < h.max) {
        d.rect(x - 10, y - 25 * s, 20, 3).fill(LUT.shadow);
        d.rect(x - 10, y - 25 * s, 20 * Math.max(0, h.hp / h.max), 3).fill(LUT.alert);
      }
      if (h.burn > 0) d.poly([x - 11, y + 4, x - 9, y - 12, x - 4, y + 5]).fill(LUT.alert);
      if (h.poison > 0) d.circle(x + 10, y - 8, 3).fill(LUT.accent);
      if (h.root > 0) d.circle(x, y, 12).stroke({ color: LUT.ink, width: 1 });
      if (h.slow > 0) d.circle(x, y + 8, 11).stroke({ color: LUT.accent, width: 2 });
    }

    // Impact flashes
    for (const f of g.flashes) {
      const p = cellPosition(g, f.floor, f.x),
        a = 1 - f.age / 0.6;
      d.circle(p.x, p.y - 20, 4 + f.age * 25).stroke({
        color: f.kind === 'cast' ? LUT.accent : f.kind === 'jam' ? LUT.alert : f.color,
        width: f.kind === 'cast' ? 3 : 1.5,
        alpha: a,
      });
    }
    this.app.render();
  }

  destroy() {
    this.disposed = true;
    this.previewGraphic?.destroy();
    if (this.app.renderer) this.app.destroy(true, { children: true });
    this.images.clear();
  }
}
