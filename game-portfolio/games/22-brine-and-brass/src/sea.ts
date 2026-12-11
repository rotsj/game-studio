import { fishX, type Expedition, type Fish } from './rules';
import type { SeaGL } from './sea-gl';

export type Rect = [number, number, number, number];
export type Stamp = { image: HTMLImageElement; frame: Rect; box: Rect; alpha: number };
export type View = {
  guided: boolean;
  pressed: boolean;
  preview: number | null;
  quiet: boolean;
  time: number;
  fraction: number;
  prior: Expedition | null;
};
const images = new Map<string, HTMLImageElement>();
let region = -1;
function load(name: string) {
  let im = images.get(name);
  if (!im) {
    im = new Image();
    im.src = './plates/' + name + '.webp';
    images.set(name, im);
  }
  return im;
}
export function prepareSea(id: number) {
  if (id === region) return;
  region = id;
  images.clear();
  for (const name of [`sea-${id}-0`, `sea-${id}-1`, `sea-${id}-2`, `swim-${id}`, 'water', 'lamp'])
    load(name);
}
export function sightings(r: Expedition) {
  const sonar = (r.region === 4 ? 15 : 35) * r.gear.vision;
  return r.fish.filter((f) => !f.taken && Math.abs(f.depth - r.depth) <= sonar);
}
export function positions(r: Expedition, v: View) {
  const blend = v.quiet ? 1 : Math.max(0, Math.min(1, v.fraction));
  const old = v.prior?.seed === r.seed ? v.prior : r;
  const lerp = (a: number, b: number) => a + (b - a) * blend;
  return {
    depth: lerp(old.depth, r.depth),
    line: lerp(old.line, r.line),
    fish: (f: Fish) => lerp(fishX(old, f), fishX(r, f)),
  };
}
class Sea {
  private stage: HTMLCanvasElement;
  private ctx?: CanvasRenderingContext2D;
  private gl?: SeaGL;
  private dead = false;
  private stampPool: Stamp[] = [];
  private count = 0;
  private width = 0;
  private height = 0;
  private pixelRatio = 0;
  private maxResolution = 1.5;
  private requestedRenderer = new URLSearchParams(location.search).get('renderer');
  private lastPaint = 0;
  private measuredFrames = 0;
  private slowFrames = 0;
  private layerCache = new Map<HTMLImageElement, HTMLCanvasElement>();
  private staticKey = '';
  private lastFrame?: [Expedition, View, number, number];
  constructor(readonly overlay: HTMLCanvasElement) {
    this.stage = this.createStage();
    void this.chooseRenderer();
  }
  private createStage() {
    const stage = document.createElement('canvas');
    stage.setAttribute('aria-hidden', 'true');
    stage.className = 'sea-plates';
    this.overlay.after(stage);
    return stage;
  }
  private fallback() {
    if (this.dead) return;
    this.stage.remove();
    this.stage = this.createStage();
    this.ctx = this.stage.getContext('2d', { alpha: false })!;
    this.stage.dataset.renderer = 'canvas';
    this.width = 0;
    this.staticKey = '';
  }
  private async chooseRenderer() {
    const mode = this.requestedRenderer;
    if (mode === 'canvas') return this.fallback();
    // Paint the same frames in 2D while the WebGL module is loading.
    this.fallback();
    const gpu = document.createElement('canvas');
    let view: SeaGL | undefined;
    try {
      const context = gpu.getContext('webgl2', {
        alpha: false,
        antialias: false,
        stencil: true,
        failIfMajorPerformanceCaveat: mode !== 'webgl',
      });
      if (!context) return;
      const debug = context.getExtension('WEBGL_debug_renderer_info');
      const renderer = debug ? String(context.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : '';
      const software = /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(renderer);
      if (!context.getContextAttributes()?.stencil || (mode !== 'webgl' && software)) {
        context.getExtension('WEBGL_lose_context')?.loseContext();
        return;
      }
      const { SeaGL } = await import('./sea-gl');
      if (this.dead) {
        context.getExtension('WEBGL_lose_context')?.loseContext();
        return;
      }
      view = new SeaGL();
      await view.init(gpu, context);
      if (this.dead) {
        view.destroy();
        return;
      }
      gpu.className = 'sea-plates';
      gpu.setAttribute('aria-hidden', 'true');
      gpu.dataset.renderer = 'webgl';
      this.stage.replaceWith(gpu);
      this.stage = gpu;
      this.ctx = undefined;
      this.gl = view;
      this.width = 0;
      this.staticKey = '';
      gpu.addEventListener(
        'webglcontextlost',
        (event) => {
          event.preventDefault();
          if (this.dead || this.gl !== view) return;
          this.gl = undefined;
          this.fallback();
          if (this.lastFrame) this.draw(...this.lastFrame);
          queueMicrotask(() => view?.destroy());
        },
        { once: true },
      );
    } catch {
      view?.destroy();
    }
  }
  private stamp(im: HTMLImageElement, frame: Rect, box: Rect, alpha = 1) {
    if (!im.complete || !im.naturalWidth) return;
    const i = this.count++;
    const token = this.stampPool[i] ?? (this.stampPool[i] = { image: im, frame, box, alpha });
    token.image = im;
    token.frame = frame;
    token.box = box;
    token.alpha = alpha;
  }
  draw(r: Expedition, v: View, w: number, h: number) {
    this.lastFrame = [r, v, w, h];
    prepareSea(r.region);
    // Some mobile WebGL adapters mask their device name. If a sequence of live
    // frames stalls, first lower backing resolution, then leave the slow adapter.
    const gap = v.time - this.lastPaint;
    this.lastPaint = v.time;
    if (!v.guided && !v.quiet && !this.requestedRenderer && gap >= 8 && gap < 1200) {
      this.measuredFrames++;
      if (gap > 42) this.slowFrames++;
      if (this.measuredFrames >= 24) {
        if (this.slowFrames >= 15) {
          if (this.maxResolution > 1) this.maxResolution = 1;
          else if (this.gl) {
            const renderer = this.gl;
            this.gl = undefined;
            this.fallback();
            renderer.destroy();
          }
        }
        this.measuredFrames = 0;
        this.slowFrames = 0;
      }
    }
    const dpr = Math.min(devicePixelRatio, this.maxResolution);
    if (this.width !== w || this.height !== h || this.pixelRatio !== dpr) {
      this.layerCache.clear();
      this.width = w;
      this.height = h;
      this.pixelRatio = dpr;
      if (this.gl) this.gl.resize(w, h, dpr);
      else {
        this.stage.width = Math.round(w * dpr);
        this.stage.height = Math.round(h * dpr);
      }
    }
    if (this.width === w && this.height === h && (v.quiet || v.guided)) {
      const key = [
        r.seed,
        r.tick,
        r.fish.filter((f) => f.taken).length,
        w,
        h,
        [...images.values()].filter((i) => i.complete && i.naturalWidth).length,
        this.stage.dataset.renderer,
      ].join('/');
      if (key === this.staticKey) return;
      this.staticKey = key;
    } else this.staticKey = '';
    const pos = positions(r, v),
      hy = h * 0.48;
    this.count = 0;
    const layer = (i: number) => {
      const im = load(`sea-${r.region}-${i}`);
      const period = Math.max(h, w * 1.52);
      const offset = v.quiet ? 0 : (pos.depth * (1 + i * 0.7)) % period;
      for (let y = -offset; y < h; y += period)
        this.stamp(im, [0, 0, 768, 1536], [0, y, w, period + 0.4]);
    };
    layer(0);
    layer(1);
    const water = load('water'),
      sheet = load('swim-' + r.region);
    const clock = v.quiet || v.guided ? 0 : v.time / 1000;
    for (let i = 0; i < 5; i++) {
      const dy = (((h * 0.17 * i - clock * 9) % h) + h) % h;
      const x = w * (0.12 + ((i * 37) % 77) / 100) + Math.sin(clock * 0.3 + i) * 8;
      this.stamp(
        water,
        [((Math.floor(clock * 3) + i) % 6) * 96, 0, 96, 96],
        [x - 11, dy, 27, 42],
        0.42,
      );
    }
    const visible = sightings(r);
    const onScreen = [];
    for (const f of visible) {
      const y = hy + ((f.depth - pos.depth) * h) / 65;
      if (y < -20 || y > h + 20) continue;
      onScreen.push(f.id);
      const x = pos.fish(f) * w;
      const frame = v.quiet ? 0 : Math.floor(clock * (f.species % 6 === 3 ? 6 : 3) + f.phase) % 6;
      const size = Math.min(70, Math.max(46, w * 0.145));
      if (!v.quiet)
        this.stamp(
          water,
          [576, 0, 96, 96],
          [x - size * 0.65, y - size * 0.17, size * 0.35, size * 0.32],
          0.4,
        );
      this.stamp(
        sheet,
        [frame * 192, (f.species % 6) * 192, 192, 192],
        [x - size / 2, y - size / 2, size, size],
      );
    }
    layer(2);
    this.stamp(
      load('lamp'),
      [0, 0, 256, 256],
      [pos.line * w - w * 0.48, hy - h * 0.46, w * 0.96, h * 0.92],
    );
    const ids = onScreen.join(',');
    if (this.stage.dataset.visible !== ids) this.stage.dataset.visible = ids;
    if (this.gl) this.gl.paint(this.stampPool, this.count);
    else if (this.ctx) {
      const c = this.ctx;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#0f273a';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < this.count; i++) {
        const s = this.stampPool[i];
        c.globalAlpha = s.alpha;
        if (s.frame[3] === 1536) {
          let layer = this.layerCache.get(s.image);
          if (!layer) {
            layer = document.createElement('canvas');
            layer.width = Math.round(w * dpr);
            layer.height = Math.ceil(s.box[3] * dpr);
            layer.getContext('2d')!.drawImage(s.image, 0, 0, layer.width, layer.height);
            this.layerCache.set(s.image, layer);
          }
          c.drawImage(layer, ...s.box);
        } else c.drawImage(s.image, ...s.frame, ...s.box);
      }
      c.globalAlpha = 1;
    }
  }
  destroy() {
    this.dead = true;
    this.gl?.destroy();
    this.stage.remove();
    this.stampPool = [];
  }
}
let active: Sea | undefined;
export function drawPlates(
  canvas: HTMLCanvasElement,
  r: Expedition,
  v: View,
  w: number,
  h: number,
) {
  if (active?.overlay !== canvas) {
    active?.destroy();
    active = new Sea(canvas);
  }
  active.draw(r, v, w, h);
}
export function leaveSea() {
  active?.destroy();
  active = undefined;
}
