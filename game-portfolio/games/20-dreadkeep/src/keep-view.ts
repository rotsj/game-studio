// Pixi's strict-CSP adapter replaces generated uniform sync functions before
// renderer initialization; the arcade deliberately disallows unsafe-eval.
import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics } from 'pixi.js';
import { BIOMES, HERO, TOOL } from './content';
import { symbol } from './art';
import type { Run } from './rules';
import { FACADES, CAPTIVES, defaultAppearance, type Appearance } from './wardrobe';
export const WIDTH = 360,
  HEIGHT = 430;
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
  private sceneryKey = '';
  private disposed = false;
  private images = new Map<number, Graphics>();
  async init(host: HTMLElement, g: Run, selected: { floor: number; x: number } | null) {
    await this.app.init({
      width: WIDTH,
      height: HEIGHT,
      background: BIOMES[g.stage.biome].sky,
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
    this.draw(g, selected);
  }
  draw(g: Run, selected: { floor: number; x: number } | null) {
    if (this.disposed || !this.app.renderer) return;
    const d = this.world,
      b = BIOMES[g.stage.biome],
      skin = FACADES.find((s) => s.id === this.look.facade) ?? FACADES[0],
      guest = CAPTIVES.find((s) => s.id === this.look.captive) ?? CAPTIVES[0];
    const sceneryKey = `${g.stage.id}:${this.look.facade}`;
    if (this.sceneryKey !== sceneryKey) {
      this.sceneryKey = sceneryKey;
      const d = this.scenery;
      d.clear();
      d.rect(0, 0, 360, 430).fill(b.sky);
      d.circle(300, 36, 31).fill({ color: 0x8de7de, alpha: 0.85 });
      d.circle(314, 29, 25).fill(b.sky);
      for (let i = 0; i < 30; i++)
        d.circle((i * 73 + 7) % 360, (i * 31 + 3) % 80, 1).fill(0xf6e4b8);
      d.poly([8, 425, 8, 37, 25, 22, 42, 37, 42, 425]).fill(skin.tower);
      d.poly([318, 425, 318, 37, 335, 22, 352, 37, 352, 425]).fill(skin.tower);
      for (let x = 8; x < 360; x += 22)
        d.rect(x, 30, 12, 14).fill(this.look.facade === 'original' ? b.color : skin.trim);
      d.rect(20, 46, 320, 365).fill(0x281a39).stroke({ color: b.color, width: 5 });
      for (let floor = 0; floor < g.stage.floors; floor++) {
        const p = cellPosition(g, floor, 0);
        d.rect(22, p.y - p.h + 8, 316, p.h - 8).fill(floor % 2 ? skin.wall + 0x080808 : skin.wall);
        for (let y = p.y - p.h + 15; y < p.y - 8; y += 20)
          for (let x = 25 + (Math.floor(y / 20) % 2) * 18; x < 333; x += 36)
            d.rect(x, y, 32, 15).stroke({ color: 0x8c62a6, width: 1, alpha: 0.19 });
        d.rect(20, p.y + 2, 320, 8).fill(this.look.facade === 'original' ? b.color : skin.trim);
        d.rect(20, p.y + 10, 320, 3).fill(0x211b35);
        for (let x = 22; x < 340; x += 28)
          d.moveTo(x, p.y + 3)
            .lineTo(x + 9, p.y + 9)
            .stroke({ color: 0xf4c6ef, width: 1, alpha: 0.35 });
        const lx = g.stage.ladder[floor] === 5 ? 327 : 31;
        if (floor < g.stage.floors - 1) {
          d.moveTo(lx - 5, p.y)
            .lineTo(lx - 5, p.y - p.h)
            .moveTo(lx + 5, p.y)
            .lineTo(lx + 5, p.y - p.h)
            .stroke({ color: 0xc8a66d, width: 2 });
          for (let y = p.y - 4; y > p.y - p.h; y -= 10)
            d.moveTo(lx - 5, y)
              .lineTo(lx + 5, y)
              .stroke({ color: 0xc8a66d, width: 2 });
        }
        for (let x = 0; x < 6; x++) {
          const c = cellPosition(g, floor, x);
          if (g.stage.blocked.some((b) => b.floor === floor && b.x === x)) {
            d.poly([
              c.x - 16,
              c.y - 3,
              c.x - 4,
              c.y - 16,
              c.x + 12,
              c.y - 7,
              c.x + 21,
              c.y - 2,
            ]).fill(0x685376);
            d.moveTo(c.x - 10, c.y - 15)
              .lineTo(c.x + 8, c.y - 2)
              .stroke({ color: 0xc5a1b4, width: 2 });
          } else d.circle(c.x, c.y - 5, 2).fill({ color: 0xd7b2ed, alpha: 0.25 });
        }
      }
    }
    d.clear();
    if (selected) {
      const p = cellPosition(g, selected.floor, selected.x);
      d.roundRect(p.x - 25, p.y - p.h + 13, 50, p.h - 13, 7)
        .fill({ color: 0xcced62, alpha: 0.12 })
        .stroke({ color: 0xd3f06d, width: 2 });
    }
    const top = cellPosition(g, g.stage.floors - 1, g.stage.ladder[g.stage.floors - 1]);
    if (g.captive === 'safe') {
      d.roundRect(top.x - 12, top.y - 38, 24, 35, 10)
        .fill(guest.color)
        .stroke({ color: 0xf2e7bb, width: 2 });
      d.circle(top.x, top.y - 29, 6).fill(0xffd59f);
      if (guest.hat === 'star') d.star(top.x, top.y - 50, 5, 9, 4).fill(0xf5d278);
      if (guest.hat === 'feather')
        d.poly([top.x, top.y - 42, top.x + 18, top.y - 60, top.x + 10, top.y - 41]).fill(0xf08baf);
      if (guest.hat === 'leaves')
        for (const dx of [-12, 12]) d.ellipse(top.x + dx, top.y - 43, 9, 4).fill(0xb4dd7d);
      if (guest.hat === 'sun') d.circle(top.x, top.y - 49, 9).stroke({ color: 0xffcf70, width: 3 });
      if (guest.hat === 'halo')
        d.ellipse(top.x, top.y - 49, 15, 4).stroke({ color: 0xe4e9fa, width: 3 });
      d.moveTo(top.x - 13, top.y - 42)
        .lineTo(top.x - 8, top.y - 48)
        .lineTo(top.x, top.y - 42)
        .lineTo(top.x + 8, top.y - 48)
        .lineTo(top.x + 13, top.y - 42)
        .stroke({ color: 0xf3d574, width: 3 });
    }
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
        d.rect(p.x - 12, by, 24, 3).fill(0x22162d);
        d.rect(p.x - 12, by, (24 * f.hp) / f.max, 3).fill(0xb8ef68);
      }
      if (f.boost > 0) d.circle(p.x, by - 10, 15).stroke({ color: 0xffbc5c, width: 1 });
      for (let i = 1; i < f.level; i++) d.circle(p.x - 7 + i * 5, by + 5, 2).fill(0xffd36d);
    }
    for (const h of g.heroes) {
      const p = cellPosition(g, h.floor, h.x),
        k = HERO[h.kind],
        x = p.x,
        y = p.y - (k.flying && h.grounded <= 0 ? 28 : 12),
        s = k.boss ? 1.3 : 1;
      const color = k.color;
      d.ellipse(x, y + 11, 10 * s, 3).fill({ color: 0x100d20, alpha: 0.5 });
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
        .stroke({ color: 0xdac5b5, width: 3 });
      d.roundRect(x - 7 * s, y - 5 * s, 14 * s, 13 * s, 3).fill(color);
      d.circle(x, y - 11 * s, 7 * s).fill(k.hidden && h.revealed <= 0 ? 0x6b5b83 : 0xf7c796);
      d.rect(x - 7 * s, y - 16 * s, 14 * s, 6 * s).fill(k.armor ? 0x9eacc1 : color);
      d.circle(x - 2, y - 11 * s, 1).fill(0x1b1726);
      d.circle(x + 3, y - 11 * s, 1).fill(0x1b1726);
      if (k.shield && h.shield)
        d.poly([x + 4, y - 6, x + 15, y - 6, x + 14, y + 5, x + 9, y + 10, x + 4, y + 5])
          .fill(0xd4dbe4)
          .stroke({ color: 0x7c87a8, width: 2 });
      if (k.healer)
        d.moveTo(x - 12, y - 15)
          .lineTo(x - 12, y + 9)
          .moveTo(x - 17, y - 10)
          .lineTo(x - 7, y - 10)
          .stroke({ color: 0xcaf883, width: 3 });
      if (k.ranged)
        d.moveTo(x + 10, y - 9)
          .lineTo(x + 10, y + 9)
          .moveTo(x + 5, y)
          .lineTo(x + 18, y)
          .stroke({ color: 0xc99d67, width: 2 });
      if (k.engineer) d.circle(x + 12, y - 1, 4).stroke({ color: 0xc2dddf, width: 3 });
      if (h.carrier) {
        d.circle(x + 11, y - 18, 5).fill(0x9ff5e2);
        d.circle(x, y, 20).stroke({ color: 0xff7679, width: 2 });
      }
      if (h.hp < h.max) {
        d.rect(x - 10, y - 25 * s, 20, 3).fill(0x27192f);
        d.rect(x - 10, y - 25 * s, 20 * Math.max(0, h.hp / h.max), 3).fill(0xff8391);
      }
      if (h.burn > 0) d.poly([x - 11, y + 4, x - 9, y - 12, x - 4, y + 5]).fill(0xff9a3f);
      if (h.poison > 0) d.circle(x + 10, y - 8, 3).fill(0xa8ea54);
      if (h.root > 0) d.circle(x, y, 12).stroke({ color: 0xe4daf6, width: 1 });
      if (h.slow > 0) d.circle(x, y + 8, 11).stroke({ color: 0x91e6f4, width: 2 });
    }
    for (const f of g.flashes) {
      const p = cellPosition(g, f.floor, f.x),
        a = 1 - f.age / 0.6;
      d.circle(p.x, p.y - 20, 4 + f.age * 25).stroke({
        color: f.color,
        width: f.kind === 'cast' ? 3 : 1,
        alpha: a,
      });
    }
    this.app.render();
  }
  destroy() {
    this.disposed = true;
    if (this.app.renderer) this.app.destroy(true, { children: true });
    this.images.clear();
  }
}
