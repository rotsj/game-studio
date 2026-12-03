import { courses, gateX, hazardX, type Race } from './rules';

/** Low-level 2D renderer used when a mobile browser refuses WebGL. */
export class CanvasRiver {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private width = 0;
  private height = 0;
  constructor(
    private host: HTMLElement,
    race: Race,
  ) {
    this.canvas.setAttribute('aria-label', 'Course map');
    host.append(this.canvas);
    this.draw(race);
  }
  private resizeCanvas() {
    const box = this.host.getBoundingClientRect();
    const width = Math.max(1, box.width);
    const height = Math.max(1, box.height);
    const scale = Math.min(devicePixelRatio, 2);
    const pixelsWide = Math.round(width * scale);
    const pixelsHigh = Math.round(height * scale);
    if (this.canvas.width !== pixelsWide || this.canvas.height !== pixelsHigh) {
      this.canvas.width = pixelsWide;
      this.canvas.height = pixelsHigh;
      this.canvas.style.width = `${width}px`;
      this.canvas.style.height = `${height}px`;
    }
    this.width = width;
    this.height = height;
  }
  draw(r: Race) {
    this.resizeCanvas();
    const { width: w, height: h } = this;
    const c = this.ctx;
    c.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
    c.fillStyle = '#0879b7';
    c.fillRect(0, 0, w, h);
    const course = courses[r.course],
      span = 95,
      px = (x: number) => w / 2 + (x * w) / 7,
      py = (z: number) => h - ((z - r.z) / span) * h;
    c.fillStyle = course.palette[0];
    c.fillRect(0, 0, w * 0.12, h);
    c.fillRect(w * 0.88, 0, w * 0.12, h);
    c.strokeStyle = '#e9fbff';
    c.lineWidth = 2;
    for (const gate of course.gates) {
      const y = py(gate.z);
      if (y < -20 || y > h + 20) continue;
      const x = px(gateX(r, gate));
      const distance = (gate.width * w) / 7;
      c.beginPath();
      c.moveTo(x - distance, y - 12);
      c.lineTo(x - distance, y + 12);
      c.moveTo(x + distance, y - 12);
      c.lineTo(x + distance, y + 12);
      c.stroke();
    }
    c.fillStyle = '#d8582d';
    for (const hazard of course.hazards) {
      const y = py(hazard.z);
      if (y > -15 && y < h + 15) c.fillRect(px(hazardX(r, hazard)) - 7, y - 5, 14, 10);
    }
    c.fillStyle = '#fff0c2';
    c.beginPath();
    c.moveTo(px(r.x), h - 34);
    c.lineTo(px(r.x) - 12, h - 10);
    c.lineTo(px(r.x) + 12, h - 10);
    c.fill();
  }
  resize() {
    this.resizeCanvas();
  }
  dispose() {
    this.canvas.remove();
  }
}
