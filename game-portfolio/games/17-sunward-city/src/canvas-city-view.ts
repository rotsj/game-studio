import { CITY_WIDTH, SCENARIOS, type City, type Kind } from './city';
import {
  art,
  bindParcels,
  dressing,
  kinds,
  network,
  neighbors,
  pigments,
  props,
  terrains,
} from './maquette';

const images = new Map<string, HTMLImageElement>();
function picture(name: string) {
  let img = images.get(name);
  if (!img) {
    img = new Image();
    img.src = art(name);
    images.set(name, img);
  }
  return img;
}
export class CanvasCityView {
  private ctx: CanvasRenderingContext2D;
  private ground = document.createElement('canvas');
  private groundKey = '';
  private city?: City;
  private selected = -1;
  private hover = -1;
  private active: Kind = 'road';
  private erase = false;
  private width = 0;
  private height = 0;
  private frame = 0;
  private anim?: { i: number; start: number };
  private cleanup: () => void;
  private controller = new AbortController();
  private atlas = picture('maquette.webp');
  private terrainImages = terrains.map((_, i) => picture('terrain-' + i + '.webp'));
  constructor(
    private canvas: HTMLCanvasElement,
    onPick: (index: number) => void,
    onPreview: (i: number) => void,
    private reduced: () => boolean,
  ) {
    this.ctx = canvas.getContext('2d')!;
    canvas.dataset.renderer = 'canvas2d';
    this.cleanup = bindParcels(
      canvas,
      (e) => {
        const { tile, ox, oy } = this.layout(),
          rect = canvas.getBoundingClientRect();
        const x = Math.floor((e.clientX - rect.x - ox) / tile),
          y = Math.floor((e.clientY - rect.y - oy) / tile);
        return x < 0 || x >= 6 || y < 0 || y >= 6 ? -1 : x + y * 6;
      },
      (i) => {
        if (this.hover === i) return;
        this.hover = i;
        onPreview(i);
        if (i >= 0) this.draw();
        else this.schedule();
      },
      onPick,
    );
    for (const im of [this.atlas, ...this.terrainImages])
      if (!im.complete) im.addEventListener('load', this.draw, { signal: this.controller.signal });
    this.resize();
  }
  private layout() {
    const tile = Math.min((this.width - 32) / CITY_WIDTH, (this.height * 0.78) / 6);
    return { tile, ox: (this.width - 6 * tile) / 2, oy: (this.height - 6 * tile) / 2 + 4 };
  }
  private plate(id: number, x: number, y: number, w: number, h: number) {
    if (id < 0 || !this.atlas.naturalWidth) return;
    this.ctx.drawImage(
      this.atlas,
      (id % 8) * 128,
      Math.floor(id / 8) * 144,
      128,
      144,
      x - w / 2,
      y - h * 0.735,
      w,
      h,
    );
  }
  private groundLayer(city: City) {
    const key = [
      this.canvas.width,
      this.canvas.height,
      this.width,
      this.height,
      city.cells.map((cell) => cell.terrain ?? 'land').join(','),
      this.terrainImages.map((image) => image.naturalWidth).join(','),
    ].join('|');
    if (key === this.groundKey) return this.ground;
    this.groundKey = key;
    this.ground.width = this.canvas.width;
    this.ground.height = this.canvas.height;
    const c = this.ground.getContext('2d')!;
    c.setTransform(this.canvas.width / this.width, 0, 0, this.canvas.height / this.height, 0, 0);
    const { tile, ox, oy } = this.layout();
    c.fillStyle = '#ab8f71';
    c.fillRect(ox - 3, oy - 3, tile * 6 + 6, tile * 6 + 11);
    c.fillStyle = '#e4d3a9';
    c.fillRect(ox - 2, oy - 2, tile * 6 + 4, tile * 6 + 4);
    city.cells.forEach((cell, i) => {
      const x = ox + (i % 6) * tile,
        y = oy + Math.floor(i / 6) * tile,
        t = cell.terrain ?? 'land',
        page = terrains.indexOf(t);
      c.fillStyle = pigments[page];
      c.fillRect(x + 0.6, y + 0.6, tile - 1, tile - 1);
      const tex = this.terrainImages[page];
      if (tex.naturalWidth) c.drawImage(tex, x + 0.6, y + 0.6, tile - 1, tile - 1);
    });
    return this.ground;
  }
  private schedule() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.draw();
    });
  }
  private draw = () => {
    if (!this.city) return;
    const c = this.ctx,
      city = this.city,
      { tile, ox, oy } = this.layout(),
      net = network(city, this.active, this.erase);
    c.clearRect(0, 0, this.width, this.height);
    c.drawImage(this.groundLayer(city), 0, 0, this.width, this.height);
    city.cells.forEach((cell, i) => {
      const x = ox + (i % 6) * tile,
        y = oy + Math.floor(i / 6) * tile,
        t = cell.terrain ?? 'land';
      if (cell.kind === 'road') {
        c.fillStyle = '#8c8a77';
        c.fillRect(x + tile * 0.32, y + tile * 0.32, tile * 0.36, tile * 0.36);
        for (const j of neighbors(i))
          if (city.cells[j].kind) {
            const dx = (j % 6) - (i % 6),
              dz = Math.floor(j / 6) - Math.floor(i / 6);
            c.lineWidth = tile * 0.31;
            c.strokeStyle = '#8c8a77';
            c.beginPath();
            c.moveTo(x + tile * 0.5, y + tile * 0.5);
            c.lineTo(x + tile * (0.5 + 0.52 * dx), y + tile * (0.5 + 0.52 * dz));
            c.stroke();
            c.lineWidth = 2;
            c.strokeStyle = net.roads.has(i) ? '#f2d189' : '#b55742';
            c.stroke();
          }
      } else {
        const prop = dressing(t, i, SCENARIOS[city.scenario].family);
        const id = cell.kind ? kinds.indexOf(cell.kind) : prop ? 24 + props.indexOf(prop) : -1;
        const p = this.anim?.i === i ? Math.min(1, (performance.now() - this.anim.start) / 300) : 1;
        this.plate(
          id,
          x + tile * 0.5,
          y + tile * 0.72,
          tile * 1.03,
          tile * 1.1 * (0.1 + 0.9 * (1 - (1 - p) ** 3)),
        );
      }
      if (i === this.selected || net.legal.has(i) || i === net.entrance || i === this.hover) {
        c.strokeStyle =
          i === this.hover
            ? net.legal.has(i)
              ? '#fff2ad'
              : '#ae3f29'
            : i === this.selected
              ? '#ac512d'
              : '#fff0c1';
        c.lineWidth = i === this.hover ? 3 : 2;
        c.setLineDash(net.legal.has(i) ? [tile * 0.16, tile * 0.08] : []);
        c.strokeRect(x + 2, y + 2, tile - 4, tile - 4);
        c.setLineDash([]);
      }
      if (i === this.hover && !this.erase && !cell.kind) {
        c.globalAlpha = 0.6;
        this.plate(kinds.indexOf(this.active), x + tile * 0.5, y + tile * 0.72, tile, tile * 1.12);
        c.globalAlpha = 1;
      }
    });
    if (this.anim) {
      if (performance.now() - this.anim.start >= 300) this.anim = undefined;
      else this.schedule();
    }
  };
  update(city: City, selected = -1, active: Kind = 'road', erase = false) {
    if (this.city && !this.reduced()) {
      const i = city.cells.findIndex((c, j) => c.kind && c.kind !== 'road' && !this.city!.cells[j].kind);
      if (i >= 0) this.anim = { i, start: performance.now() };
    }
    this.city = city;
    this.selected = selected;
    this.active = active;
    this.erase = erase;
    this.schedule();
  }
  rotate() {
    /* This north-up survey retains its original parcel coordinates. */
  }
  resize() {
    const r = this.canvas.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 2);
    if (
      this.width === r.width &&
      this.height === r.height &&
      this.canvas.width === Math.round(r.width * scale)
    ) return;
    this.width = Math.max(1, r.width);
    this.height = Math.max(1, r.height);
    this.canvas.width = Math.round(this.width * scale);
    this.canvas.height = Math.round(this.height * scale);
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.draw();
  }
  project(i: number, r = this.canvas.getBoundingClientRect()) {
    const { tile, ox, oy } = this.layout();
    return { x: r.x + ox + ((i % 6) + 0.5) * tile, y: r.y + oy + (Math.floor(i / 6) + 0.5) * tile };
  }
  dispose() {
    this.cleanup();
    this.controller.abort();
    cancelAnimationFrame(this.frame);
  }
}
