// The CSP adapter supplies prewritten uniform synchronization routines.
import 'pixi.js/unsafe-eval';
import { Container, WebGLRenderer, Rectangle, Sprite, Texture } from 'pixi.js';
import type { Rect, Token } from './garden-scene';

export class PixiView {
  private renderer = new WebGLRenderer<HTMLCanvasElement>();
  private stage = new Container();
  private scenery = new Container();
  private disposed = false;
  private pool: Sprite[] = [];
  private sprites = new Container();
  private plates: Sprite[] = [];
  private bounds?: Sprite;
  private frames = new Map<HTMLImageElement, Map<string, Texture>>();
  private sources = new Map<HTMLImageElement, Texture>();
  async init(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
    await this.renderer.init({
      canvas,
      context,
      width: 8,
      height: 8,
      backgroundAlpha: 0,
      resolution: 1,
      antialias: false,
      powerPreference: 'low-power',
      hello: false,
    });
    this.stage.addChild(this.scenery, this.sprites);
  }
  resize(w: number, h: number, resolution: number) {
    this.renderer.resolution = resolution;
    this.renderer.resize(w, h);
  }
  layers(ground: HTMLCanvasElement, light: HTMLCanvasElement, clip: Rect, mask: HTMLImageElement) {
    for (const s of this.plates) {
      this.scenery.removeChild(s);
      s.destroy({ texture: true, textureSource: true });
    }
    this.plates = [ground, light].map((c, i) => {
      const s = new Sprite(Texture.from(c, true));
      this.scenery.addChildAt(s, i);
      return s;
    });
    this.bounds ??= new Sprite(Texture.from(mask, true));
    this.bounds.position.set(clip.x, clip.y);
    this.bounds.width = clip.w;
    this.bounds.height = clip.h;
    this.scenery.addChild(this.bounds);
    this.plates[1].setMask({ mask: this.bounds, channel: 'red' });
    // The alpha pass only changes on placement/resize. Keep late-wave sprites
    // out of its render target and reuse the baked result between ticks.
    if (!this.scenery.isCachedAsTexture) this.scenery.cacheAsTexture({ resolution: 1 });
    this.scenery.updateCacheTexture();
  }
  private texture(token: Token) {
    let table = this.frames.get(token.sheet);
    if (!table) {
      this.frames.set(token.sheet, (table = new Map()));
      this.sources.set(token.sheet, Texture.from(token.sheet, true));
    }
    const f = token.frame,
      key = f.x + ',' + f.y;
    let texture = table.get(key);
    if (!texture) {
      texture = new Texture({
        source: this.sources.get(token.sheet)!.source,
        frame: new Rectangle(f.x, f.y, f.w, f.h),
      });
      table.set(key, texture);
    }
    return texture;
  }
  draw(items: Token[], count: number) {
    for (let i = 0; i < count; i++) {
      const t = items[i],
        s = this.pool[i] ?? (this.pool[i] = this.sprites.addChild(new Sprite()));
      s.visible = true;
      s.anchor.set(0.5);
      s.texture = this.texture(t);
      s.position.set(t.x, t.y);
      s.width = t.width;
      s.height = t.height;
      s.rotation = t.angle;
      s.alpha = t.alpha;
    }
    for (let i = count; i < this.pool.length; i++) this.pool[i].visible = false;
    this.renderer.render({ container: this.stage });
  }
  destroy() {
    if (this.disposed) return;
    this.disposed = true;
    this.bounds?.texture?.destroy(true);
    for (const plate of this.plates) plate.texture?.destroy(true);
    this.stage.destroy({ children: true });
    for (const table of this.frames.values()) for (const t of table.values()) t.destroy();
    for (const t of this.sources.values()) t.destroy(true);

    this.renderer.destroy();
  }
}
