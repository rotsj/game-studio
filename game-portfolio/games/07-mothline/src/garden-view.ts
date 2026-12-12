import {
  boardGeometry,
  frameBox,
  GardenActors,
  image,
  lightLayer,
  sceneArt,
  scenery,
  type Geometry,
  type SceneArt,
} from './garden-scene';
import type { Garden, Lamp } from './rules';
import type { PixiView } from './pixi-view';
export { boardGeometry };

type Snapshot = {
  g: Garden;
  selected: number;
  preview?: Lamp['kind'];
  time: number;
  reduced: boolean;
};
export class Conservatory {
  readonly actors = new GardenActors();
  private host?: HTMLElement;
  private observer = new ResizeObserver(() => this.resize());
  private canvas = document.createElement('canvas');
  private ground = document.createElement('canvas');
  private light = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private geo?: Geometry;
  private art?: SceneArt;
  private route = -1;
  private high?: HTMLImageElement;
  private geometryKey = '';
  private garden = -1;
  private load?: Promise<void>;
  private generation = 0;
  private hardware?: PixiView;
  private glCanvas?: HTMLCanvasElement;
  private disposed = false;
  private triedGL = false;
  private lights = new URLSearchParams(location.search).get('light') !== '0';
  private snapshot?: Snapshot;
  private lastLight = '';
  private dirty = true;
  private previous = '';
  ready(garden: number) {
    return !!this.art && this.route === garden % 4;
  }
  async init(host: HTMLElement, g: Garden, selected: number) {
    this.host = host;
    this.observer.disconnect();
    this.observer.observe(host);
    host.prepend(this.glCanvas ?? this.canvas);
    this.canvas.dataset.renderer = 'canvas';
    if (this.garden !== g.garden) {
      this.dirty = true;
      this.garden = g.garden;
    }
    if (this.route !== g.garden % 4 || !this.load) {
      this.route = g.garden % 4;
      this.art = undefined;
      const generation = ++this.generation;
      this.load = sceneArt(g.garden).then((a) => {
        if (this.disposed || this.generation !== generation) return;
        this.art = { ...a, specimens: this.high ?? a.specimens };
        this.dirty = true;
      });
    }
    this.resize();
    this.draw(g, selected);
    await this.load;
    if (this.disposed || this.host !== host || !this.art) return;
    this.paint();
    (this.glCanvas ?? this.canvas).dataset.ready = 'true';
    host.dataset.ready = 'true';
    if (!this.triedGL) {
      this.triedGL = true;
      void this.upgrade();
    }
  }
  private async upgrade() {
    const canvas = document.createElement('canvas');
    const onLoss = (event: Event) => {
      event.preventDefault();
      if (this.disposed || this.glCanvas !== canvas) return;
      canvas.replaceWith(this.canvas);
      this.glCanvas = undefined;
      this.hardware?.destroy();
      this.hardware = undefined;
      this.geometryKey = '';
      this.dirty = true;
      this.previous = '';
      this.resize();
      this.paint();
    };
    canvas.addEventListener('webglcontextlost', onLoss);
    try {
      const tier = new URLSearchParams(location.search).get('renderer');
      if (tier === 'canvas' || (tier !== 'pixi' && this.snapshot?.reduced)) return;
      const gl = canvas.getContext('webgl2', {
        alpha: true,
        stencil: true,
        antialias: false,
        failIfMajorPerformanceCaveat: tier !== 'pixi',
        powerPreference: 'low-power',
      });
      if (!gl) return;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      if (
        tier !== 'pixi' &&
        info &&
        /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
          gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
        )
      ) {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return;
      }
      const { PixiView } = await import('./pixi-view');
      if (this.disposed) return;
      const view = new PixiView();
      await view.init(canvas, gl);
      const high = await image('specimens.webp');
      this.high = high;
      if (this.art) this.art.specimens = high;
      if (this.disposed) {
        view.destroy();
        return;
      }
      this.hardware = view;
      this.glCanvas = canvas;
      canvas.dataset.renderer = 'pixi';
      canvas.dataset.ready = 'true';
      this.canvas.replaceWith(canvas);
      this.geometryKey = '';
      this.dirty = true;
      this.previous = '';
      this.resize();
      this.paint();
    } catch {
      /* The already drawn atlas-backed Canvas stays interactive. */
    }
  }
  private resize() {
    if (!this.host) return;
    const w = this.host.clientWidth,
      h = this.host.clientHeight;
    if (!w || !h) return;
    const res = Math.min(devicePixelRatio || 1, w * h > 650000 ? 1 : 1.5);
    this.geo = boardGeometry(w, h);
    const geometryKey = [w, h, res, this.geo.top, this.geo.height].join('/');
    if (geometryKey === this.geometryKey) {
      if (this.dirty) this.paint();
      return;
    }
    this.geometryKey = geometryKey;
    if (this.ground.width !== w || this.ground.height !== h) {
      this.ground.width = this.light.width = w;
      this.ground.height = this.light.height = h;
    }
    if (this.hardware) {
      this.canvas.width = this.canvas.height = 1;
    } else {
      this.canvas.width = Math.round(w * res);
      this.canvas.height = Math.round(h * res);
      this.ctx.setTransform(res, 0, 0, res, 0, 0);
    }
    this.hardware?.resize(w, h, res);
    this.dirty = true;
    this.paint();
  }
  draw(
    g: Garden,
    selected: number,
    preview?: Lamp['kind'],
    time = performance.now() / 1000,
    reduced = false,
  ) {
    this.snapshot = { g, selected, preview, time, reduced };
    this.paint();
  }
  private paint() {
    if (!this.art || !this.snapshot || !this.geo || this.disposed) return;
    const { g, selected, preview, time, reduced } = this.snapshot;
    const lightKey = [
      g.garden,
      g.status,
      selected,
      preview,
      ...g.lamps.map((l) => [l.kind, l.level, l.branch, l.slot].join('-')),
    ].join('|');
    const key = [
      lightKey,
      g.time,
      g.kills,
      g.health,
      Math.floor(time * (g.status === 'wave' ? (reduced ? 20 : 60) : reduced ? 4 : 14)),
    ].join('/');
    if (!this.dirty && key === this.previous) return;
    this.previous = key;
    if (this.dirty) scenery(this.ground, g, this.geo, this.art);
    if (this.dirty || lightKey !== this.lastLight) {
      lightLayer(this.light, g, this.geo, selected, preview, this.art);
      if (!this.lights)
        this.light.getContext('2d')!.clearRect(0, 0, this.light.width, this.light.height);
      this.hardware?.layers(this.ground, this.light, frameBox(this.geo), this.art.mask);
      this.lastLight = lightKey;
    }
    this.dirty = false;
    this.actors.update(g, this.geo, this.art, selected, preview, time, reduced);
    if (this.hardware) this.hardware.draw(this.actors.pool, this.actors.count);
    else {
      const c = this.ctx;
      c.clearRect(0, 0, this.ground.width, this.ground.height);
      c.drawImage(this.ground, 0, 0);
      c.drawImage(this.light, 0, 0);
      for (let i = 0; i < this.actors.count; i++) {
        const s = this.actors.pool[i],
          f = s.frame;
        c.save();
        c.translate(s.x, s.y);
        c.rotate(s.angle);
        c.globalAlpha = s.alpha;
        c.drawImage(s.sheet, f.x, f.y, f.w, f.h, -s.width / 2, -s.height / 2, s.width, s.height);
        c.restore();
      }
    }
  }
  detach() {
    this.observer.disconnect();
    this.host = undefined;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.detach();
    this.hardware?.destroy();
    this.canvas.remove();
    this.glCanvas?.remove();
  }
}
