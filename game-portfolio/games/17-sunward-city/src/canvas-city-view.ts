import { CITY_WIDTH, SCENARIOS, validParcels, type City, type Kind } from './city';

const TERRAIN_COLOR: Record<string, string> = {
  water: '#5ea9c9',
  ridge: '#9aa9b2',
  marsh: '#76b09f',
  clay: '#d98a6c',
  coast: '#eed9a6',
  land: '#8cc084',
};

export class CanvasCityView {
  private ctx: CanvasRenderingContext2D;
  private city?: City;
  private selected = -1;
  private activeKind: Kind = 'road';
  private eraseMode = false;
  private cssWidth = 0;
  private cssHeight = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private onPick: (index: number) => void,
  ) {
    this.ctx = canvas.getContext('2d')!;
    canvas.dataset.renderer = 'canvas2d';
    canvas.addEventListener('pointerup', this.pick);
  }

  private resizeCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const scale = Math.min(devicePixelRatio, 2);
    const pixelsWide = Math.round(width * scale);
    const pixelsHigh = Math.round(height * scale);
    if (this.canvas.width !== pixelsWide || this.canvas.height !== pixelsHigh) {
      this.canvas.width = pixelsWide;
      this.canvas.height = pixelsHigh;
    }
    this.cssWidth = width;
    this.cssHeight = height;
    return { width, height, scale };
  }

  private layout() {
    const rows = 6;
    const tile = Math.min((this.cssWidth - 32) / CITY_WIDTH, (this.cssHeight * 0.54) / rows);
    const ox = (this.cssWidth - tile * CITY_WIDTH) / 2;
    const oy = (this.cssHeight - tile * rows) / 2 - 20;
    return { tile, ox, oy };
  }

  update(city: City, selected = -1, activeKind: Kind = 'road', erase = false) {
    this.city = city;
    this.selected = selected;
    this.activeKind = activeKind;
    this.eraseMode = erase;
    const { width, height, scale } = this.resizeCanvas();
    const { tile, ox, oy } = this.layout();
    const c = this.ctx;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.fillStyle = '#dff2f8';
    c.fillRect(0, 0, width, height);

    const valid = new Set(
      erase
        ? city.cells.flatMap((cell, i) => (cell.kind ? [i] : []))
        : validParcels(city, activeKind),
    );
    const entrance = SCENARIOS[city.scenario].entrance;

    c.fillStyle = '#16324f';
    c.fillRect(ox - 4, oy - 4, tile * CITY_WIDTH + 8, tile * 6 + 12);

    city.cells.forEach((cell, index) => {
      const x = ox + (index % CITY_WIDTH) * tile;
      const y = oy + Math.floor(index / CITY_WIDTH) * tile;
      c.fillStyle = TERRAIN_COLOR[cell.terrain ?? 'land'] ?? '#8cc084';
      c.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      if (cell.kind) {
        c.fillStyle = cell.kind === 'road' ? '#16324f' : '#fbf9f3';
        c.fillRect(x + tile * 0.18, y + tile * 0.18, tile * 0.64, tile * 0.64);
        c.strokeStyle = '#16324f';
        c.lineWidth = 1.5;
        c.strokeRect(x + tile * 0.18, y + tile * 0.18, tile * 0.64, tile * 0.64);
        c.fillStyle = cell.kind === 'road' ? '#f4b926' : '#16324f';
        c.font = `700 ${Math.max(10, tile * 0.28)}px system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(cell.kind[0].toUpperCase(), x + tile / 2, y + tile / 2);
      }
      if (index === selected || index === entrance || valid.has(index)) {
        c.strokeStyle =
          index === selected ? '#d9534f' : valid.has(index) ? (erase ? '#d9534f' : '#f4b926') : '#fbf9f3';
        c.lineWidth = 2.5;
        c.strokeRect(x + 3, y + 3, tile - 6, tile - 6);
      }
    });
  }

  private pick = (event: PointerEvent) => {
    if (!this.city) return;
    const { tile, ox, oy } = this.layout();
    const x = Math.floor((event.offsetX - ox) / tile);
    const y = Math.floor((event.offsetY - oy) / tile);
    if (x < 0 || x >= CITY_WIDTH || y < 0 || y >= 6) return;
    const index = x + y * CITY_WIDTH;
    if (index < this.city.cells.length) this.onPick(index);
  };

  rotate() {}
  resize() {
    if (this.city) this.update(this.city, this.selected, this.activeKind, this.eraseMode);
  }
  project(index: number) {
    const { tile, ox, oy } = this.layout();
    const b = this.canvas.getBoundingClientRect();
    return {
      x: b.left + ox + ((index % CITY_WIDTH) + 0.5) * tile,
      y: b.top + oy + (Math.floor(index / CITY_WIDTH) + 0.5) * tile,
    };
  }
  dispose() {
    this.canvas.removeEventListener('pointerup', this.pick);
  }
}
