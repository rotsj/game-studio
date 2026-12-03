import { CITY_WIDTH, type City } from './city';

export class CanvasCityView {
  private ctx: CanvasRenderingContext2D;
  private city?: City;
  private selected = -1;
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

  update(city: City, selected = -1) {
    this.city = city;
    this.selected = selected;
    const { width, height, scale } = this.resizeCanvas();
    const rows = Math.ceil(city.cells.length / CITY_WIDTH);
    const tile = Math.min(width / CITY_WIDTH, height / rows);
    const c = this.ctx;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.fillStyle = '#198bb6';
    c.fillRect(0, 0, width, height);
    city.cells.forEach((cell, index) => {
      const x = (index % CITY_WIDTH) * tile;
      const y = Math.floor(index / CITY_WIDTH) * tile;
      c.fillStyle =
        cell.terrain === 'water' ? '#31b7d1' : cell.terrain === 'ridge' ? '#a6b7a8' : '#8bd66f';
      c.fillRect(x, y, tile - 1, tile - 1);
      if (cell.kind) {
        c.fillStyle = '#34465a';
        c.fillRect(x + tile * 0.22, y + tile * 0.22, tile * 0.56, tile * 0.56);
        c.fillStyle = '#fff';
        c.font = `${Math.max(8, tile * 0.22)}px sans-serif`;
        c.fillText(cell.kind[0].toUpperCase(), x + tile * 0.4, y + tile * 0.62);
      }
      if (index === selected) {
        c.strokeStyle = '#ffd25f';
        c.lineWidth = 3;
        c.strokeRect(x + 2, y + 2, tile - 4, tile - 4);
      }
    });
  }

  private pick = (event: PointerEvent) => {
    if (!this.city) return;
    const rows = Math.ceil(this.city.cells.length / CITY_WIDTH);
    const tile = Math.min(this.cssWidth / CITY_WIDTH, this.cssHeight / rows);
    const x = Math.floor(event.offsetX / tile);
    const y = Math.floor(event.offsetY / tile);
    if (x < 0 || x >= CITY_WIDTH || y < 0 || y >= rows) return;
    const index = x + y * CITY_WIDTH;
    if (index < this.city.cells.length) this.onPick(index);
  };

  rotate() {}
  resize() {
    if (this.city) this.update(this.city, this.selected);
  }
  project(index: number) {
    return index;
  }
  dispose() {
    this.canvas.removeEventListener('pointerup', this.pick);
  }
}
