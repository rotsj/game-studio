// Pixi's precompiled uniform synchronizers keep the game under script-src self.
import 'pixi.js/unsafe-eval';
import { Container, Sprite, Texture, WebGLRenderer, Rectangle } from 'pixi.js';
import type { Stamp } from './sea';
export class SeaGL {
  private renderer = new WebGLRenderer<HTMLCanvasElement>();
  private stage = new Container();
  private pool: Sprite[] = [];
  private sheets = new Map<HTMLImageElement, { sheet: Texture; cuts: Map<string, Texture> }>();
  async init(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
    await this.renderer.init({
      canvas,
      context,
      width: 8,
      height: 8,
      backgroundColor: 0x0f273a,
      hello: false,
      antialias: false,
    });
  }
  resize(w: number, h: number, dpr: number) {
    this.renderer.resolution = dpr;
    this.renderer.resize(w, h);
  }
  paint(stamps: Stamp[], count: number) {
    for (let i = 0; i < count; i++) {
      const s = stamps[i];
      let page = this.sheets.get(s.image);
      if (!page) {
        page = { sheet: Texture.from(s.image, true), cuts: new Map() };
        this.sheets.set(s.image, page);
      }
      const key = s.frame.join('/');
      let cut = page.cuts.get(key);
      if (!cut) {
        cut = new Texture({ source: page.sheet.source, frame: new Rectangle(...s.frame) });
        page.cuts.set(key, cut);
      }
      const sprite = this.pool[i] ?? (this.pool[i] = this.stage.addChild(new Sprite()));
      sprite.visible = true;
      sprite.texture = cut;
      sprite.alpha = s.alpha;
      sprite.position.set(s.box[0], s.box[1]);
      sprite.width = s.box[2];
      sprite.height = s.box[3];
    }
    for (let i = count; i < this.pool.length; i++) this.pool[i].visible = false;
    this.renderer.render({ container: this.stage });
  }
  destroy() {
    this.stage.destroy({ children: true });
    for (const page of this.sheets.values()) {
      for (const cut of page.cuts.values()) cut.destroy();
      page.sheet.destroy(true);
    }
    this.renderer.destroy();
  }
}
