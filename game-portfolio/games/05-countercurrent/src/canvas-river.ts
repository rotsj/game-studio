import { courses, gateX, safeGateX, type Race } from './rules';
import { projectSteering, type SteeringPreview } from './steering';
import {
  actors,
  actorNames,
  courseFile,
  px,
  py,
  WORLD_WIDTH,
  TILE,
  DEPTH,
  type Actor,
} from './projection';
import type { Relief } from './relief';

export type RiverView = {
  target?: number | null;
  pressed?: boolean;
  ready?: boolean;
  reducedMotion?: boolean;
  clock?: number;
  surge?: boolean;
};
const loadImage = (src: string) => {
  const image = new Image();
  image.src = src;
  return image;
};
const available = (image: HTMLImageElement) => image.complete && image.naturalWidth > 0;
let fleet: HTMLImageElement, wake: HTMLImageElement, ribbon: HTMLImageElement;

let preferBaked = false;
export class CanvasRiver {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private plate: HTMLImageElement;
  private tile = document.createElement('canvas');
  private baked = false;
  private bakePlate() {
    if (!available(this.plate)) return;
    const w = this.canvas.width,
      h = Math.ceil((this.canvas.height * TILE) / DEPTH);
    if (this.baked) return;
    this.tile.width = w;
    this.tile.height = h;
    this.tile.getContext('2d', { alpha: false })!.drawImage(this.plate, 0, 0, w, h);
    this.baked = true;
    this.plate.onload = null;
    this.plate.removeAttribute('src');
  }
  private relief?: Relief;
  private disposed = false;
  private primary = false;
  private lastPresented = 0;
  private displayFrame: number | null = null;
  private slowFrames = 0;
  private forceModel = new URLSearchParams(location.search).get('graphics') === 'three';
  private lastRace: Race;
  private lastView: RiverView = {};
  private lastGates: number;
  private lastHull: number;
  private gateAt = -Infinity;
  private hitAt = -Infinity;
  private launchAt = -Infinity;
  private surgeAt = -Infinity;
  private forecast?: SteeringPreview;
  private releaseAt = -Infinity;
  private held = false;
  private width = 0;
  private height = 0;
  constructor(
    private host: HTMLElement,
    race: Race,
  ) {
    this.lastRace = race;
    this.lastGates = race.gates;
    this.lastHull = race.hull;
    fleet ??= loadImage('./river/regatta.webp');
    wake ??= loadImage('./river/spray.webp');
    ribbon ??= loadImage('./river/gate-ribbon.svg');
    this.plate = loadImage(courseFile(race.course) + '.avif');
    this.host.dataset.renderer = 'canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    host.append(this.canvas);
    this.plate.onload = () => {
      if (!this.disposed) {
        this.bakePlate();
        this.draw(this.lastRace, this.lastView);
      }
    };
    this.resize();
    void this.openRelief();
  }
  private useBake() {
    this.primary = false;
    this.host.dataset.renderer = 'canvas';
    const relief = this.relief;
    this.relief = undefined;
    relief?.dispose();
  }
  private async openRelief() {
    if (preferBaked && !this.forceModel) return;
    try {
      const { Relief } = await import('./relief');
      if (this.disposed) return;
      const renderer = new Relief(this.host, this.lastRace.course, () => {
        if (this.disposed || !this.relief) return;
        preferBaked = true;
        this.useBake();
        this.draw(this.lastRace, this.lastView);
      });
      this.relief = renderer;
      await renderer.load();
      if (this.disposed) return;
      this.primary = true;
      this.host.dataset.renderer = 'three';
      this.draw(this.lastRace, this.lastView);
    } catch {
      if (!this.disposed) {
        this.relief?.dispose();
        this.relief = undefined;
      }
    }
  }
  resize() {
    const box = this.host.getBoundingClientRect();
    this.width = Math.max(1, box.width);
    this.height = Math.max(1, box.height);
    const dpr = Math.min(devicePixelRatio, 1.5);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
  }
  private drawPlate(r: Race, w: number, h: number) {
    const c = this.ctx,
      height = (TILE / DEPTH) * h;
    if (!this.baked) this.bakePlate();
    if (!this.baked) {
      c.fillStyle = '#275c83';
      c.fillRect(0, 0, w, h);
      return;
    }
    const offset = py(0, r, h) % height;
    // The projected course repeats along model Z, including when a tile straddles the camera.
    for (let y = offset - height; y < h; y += height)
      c.drawImage(this.tile, 0, y, w, height + 0.35);
  }
  private drawActors(items: Actor[], race: Race, w: number, h: number) {
    const c = this.ctx;
    if (!available(fleet)) return;
    for (const a of items) {
      const sizeX = ((1.8 * a.scale) / WORLD_WIDTH) * w,
        sizeY = ((1.8 * a.scale) / DEPTH) * h;
      const x = px(a.x, w),
        y = py(a.z, race, h);
      const row = actorNames.indexOf(a.name);
      c.drawImage(
        fleet,
        (row < 3 ? a.pose : row - 3) * 256,
        Math.min(row, 3) * 256,
        256,
        256,
        x - sizeX / 2,
        y - sizeY / 2,
        sizeX,
        sizeY,
      );
    }
  }
  draw(race: Race, view: RiverView = {}) {
    const c = this.ctx,
      w = this.width,
      h = this.height,
      now = view.clock ?? performance.now() / 1000;
    // Several fixed steps or input samples can arrive before the display presents.
    // Avoid resubmitting identical controls to the same compositor frame. Keep the
    // latest snapshot for immediate context loss and always draw a discrete event.
    const stamp = document.timeline.currentTime;
    const previous = this.lastRace;
    if (
      typeof stamp === 'number' &&
      stamp === this.displayFrame &&
      race.time > previous.time &&
      view.pressed === this.lastView.pressed &&
      view.target === this.lastView.target &&
      race.nextGate === previous.nextGate &&
      race.hull === previous.hull &&
      race.boosting === previous.boosting &&
      race.status === previous.status
    ) {
      this.lastRace = race;
      this.lastView = view;
      return;
    }
    if (typeof stamp === 'number') this.displayFrame = stamp;
    const reduced = !!view.reducedMotion;
    if (this.primary && !this.forceModel && race.time > this.lastRace.time) {
      // Base the quality change on delivered frames. Step cadence and steering
      // remain exclusively with the host, including during this handover.
      const interval = now - this.lastPresented;
      if (this.lastPresented > 0)
        this.slowFrames = interval > 0.043 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2);
      this.lastPresented = now;
      if ((this.slowFrames >= 10 || this.relief!.gpuBackedUp()) && this.baked) {
        preferBaked = true;
        this.useBake();
      }
    }
    if (this.lastView.ready && !view.ready) this.launchAt = now;
    if (!this.lastRace.boosting && race.boosting) this.surgeAt = now;
    if (race.gates > this.lastGates) this.gateAt = now;
    if (race.hull < this.lastHull) this.hitAt = now;
    this.lastGates = race.gates;
    this.lastHull = race.hull;
    this.lastRace = race;
    this.lastView = view;
    const items = actors(race);
    c.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
    c.clearRect(0, 0, w, h);
    if (this.primary) this.relief!.draw(race, items, w, h, reduced ? 0 : now);
    else this.drawPlate(race, w, h);
    const pos = (x: number, z: number) => [px(x, w), py(z, race, h)] as const;
    const boatX = px(race.x, w),
      boatY = 0.79 * h,
      course = courses[race.course];
    // Thin paired stitches mark the simulation's speed seam. Keep hazard signs and
    // the brighter proposed helm path above this moving water.
    c.lineWidth = 1.5;
    c.strokeStyle = '#b9dbcfb3';
    c.setLineDash([6, 12]);
    c.lineDashOffset = reduced ? 0 : race.z * 0.12;
    c.beginPath();
    for (let y = 0; y <= h + 8; y += 8) {
      const z = race.z + (0.79 - y / h) * DEPTH * 11;
      const x = px(Math.sin(z * 0.035 + race.course * 0.7) * 0.65, w);
      if (y === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    c.setLineDash([]);
    // A broken wash demarcates the exact bank collision margin. The graphite lip
    // remains outside that line; under Surge the safe width contracts with physics.
    const bank = race.boosting ? 1.64 : 1.74;
    c.lineWidth = 1;
    c.strokeStyle = '#c8e3d39c';
    c.setLineDash([2, 4, 8, 7]);
    c.lineDashOffset = reduced ? 0 : race.z * 0.26;
    for (const side of [-1, 1]) {
      const x = px(side * bank, w);
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, h);
      c.stroke();
    }
    c.setLineDash([]);
    for (const item of items) {
      if (!['rock', 'breaker', 'barge', 'buoy'].includes(item.name)) continue;
      const radius = item.name === 'rock' ? 0.32 : item.name === 'barge' ? 0.42 : 0.3;
      const x = px(item.x, w),
        y = py(item.z, race, h);
      c.strokeStyle = '#d5e7dbb8';
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(x, y, (radius * w) / WORLD_WIDTH, 4, 0, 0.1, Math.PI - 0.1);
      c.stroke();
    }
    for (let i = 0; i < course.gates.length; i++) {
      const g = course.gates[i],
        y = py(g.z, race, h);
      if (y < -20 || y > h + 20) continue;
      const active = i === race.nextGate;
      const lane = (x: number, half: number, fast: boolean) => {
        const mid = px(x, w),
          span = (half * w) / WORLD_WIDTH;
        c.fillStyle = fast ? 'rgba(246,175,89,.13)' : 'rgba(224,241,222,.10)';
        c.fillRect(mid - span, y - 3, span * 2, 7);
        c.strokeStyle = fast ? '#ffd19d' : '#e3f2df';
        c.lineWidth = active ? 2 : 1.5;
        c.setLineDash(fast ? [5, 4] : [2, 5]);
        c.beginPath();
        c.moveTo(mid - span, y);
        c.lineTo(mid + span, y);
        c.stroke();
        c.setLineDash([]);
        c.save();
        c.translate(mid, y - 8);
        c.fillStyle = fast ? '#ffcd87' : '#e9eedb';
        c.strokeStyle = '#294858';
        c.lineWidth = 1.5;
        c.beginPath();
        if (g.route && fast) {
          c.moveTo(2, -7);
          c.lineTo(-5, 1);
          c.lineTo(-1, 1);
          c.lineTo(-2, 6);
          c.lineTo(5, -2);
          c.lineTo(1, -2);
          c.closePath();
        } else if (fast) {
          c.moveTo(0, -5);
          c.lineTo(4, 0);
          c.lineTo(0, 5);
          c.lineTo(-4, 0);
          c.closePath();
        } else c.arc(0, 0, 3.8, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.restore();
        if (active && fast) {
          c.fillStyle = '#ffae70';
          c.strokeStyle = '#344551';
          c.lineWidth = 1;
          for (const side of [-1, 1]) {
            const flag = mid + side * span;
            c.beginPath();
            c.moveTo(flag, y - 12);
            c.lineTo(flag - side * 9, y - 12);
            c.lineTo(flag, y - 7);
            c.closePath();
            c.fill();
            c.stroke();
          }
          c.fillStyle = '#14364e';
          c.fillRect(mid - 11, y + 4, 22, 12);
          c.fillStyle = '#fff0ce';
          c.font = 'bold 9px monospace';
          c.textAlign = 'center';
          c.fillText(String(i + 1).padStart(2, '0'), mid, y + 13);
        }
      };
      lane(gateX(race, g), g.width, true);
      if (g.route) lane(safeGateX(race, g), g.safeWidth ?? 0.4, false);
    }
    if (!reduced && !view.ready && available(wake)) {
      const frame = Math.floor(race.time * 18) % 24;
      const sx = (race.boosting ? 0.39 : 0.3) * w,
        sy = (race.boosting ? 0.21 : 0.14) * h;
      c.drawImage(
        wake,
        (frame % 6) * 512,
        Math.floor(frame / 6) * 512,
        512,
        512,
        boatX - sx / 2,
        boatY + 0.022 * h,
        sx,
        sy,
      );
    }
    const fY = py(course.length, race, h);
    if (fY > -20 && fY < h + 20) {
      const x = px(-1.74, w),
        s = (px(1.74, w) - x) / 24;
      for (let j = 0; j < 2; j++)
        for (let k = 0; k < 24; k++) {
          c.fillStyle = (k + j) % 2 ? '#203c4b' : '#f1e9ce';
          c.fillRect(x + k * s, fY + (j - 1) * s * 0.55, s + 0.2, s * 0.55 + 0.2);
        }
    }
    if (!this.primary) {
      c.fillStyle = '#15394b66';
      c.beginPath();
      c.ellipse(boatX + 0.013 * w, boatY + 0.012 * h, 0.042 * w, 0.032 * h, -0.03, 0, Math.PI * 2);
      c.fill();
      this.drawActors(items, race, w, h);
    }
    const pressed = !!view.pressed && view.target != null;
    if (pressed) {
      this.forecast = projectSteering(race, view.target!, view.surge);
      this.canvas.dataset.preview = this.forecast.outcome;
    } else {
      delete this.canvas.dataset.preview;
      if (this.held) this.releaseAt = now;
    }
    this.held = pressed;
    if (this.forecast && (pressed || now - this.releaseAt < 0.1)) {
      const p = this.forecast,
        end = p.points[p.points.length - 1],
        [ex, ey] = pos(end.x, end.z);
      c.save();
      c.globalAlpha = pressed ? 1 : Math.max(0, 1 - (now - this.releaseAt) * 10);
      c.beginPath();
      c.moveTo(boatX, boatY - 0.035 * h);
      for (const pt of p.points.slice(1)) c.lineTo(...pos(pt.x, pt.z));
      c.strokeStyle = '#163a52';
      c.lineWidth = 4;
      c.stroke();
      c.setLineDash([5, 4]);
      c.strokeStyle = '#fff5d5';
      c.lineWidth = 2;
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.lineWidth = 2.5;
      if (p.outcome === 'hit' || p.outcome === 'miss') {
        c.strokeStyle = '#ffae74';
        c.moveTo(ex - 6, ey - 6);
        c.lineTo(ex + 6, ey + 6);
        c.moveTo(ex + 6, ey - 6);
        c.lineTo(ex - 6, ey + 6);
      } else if (p.outcome === 'clear') {
        c.moveTo(ex, ey - 7);
        c.lineTo(ex + 7, ey);
        c.lineTo(ex, ey + 7);
        c.lineTo(ex - 7, ey);
        c.closePath();
      } else c.arc(ex, ey, 5, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    const age = now - this.gateAt;
    if (age < 0.16 && !reduced && race.nextGate > 0 && available(ribbon)) {
      const g = course.gates[race.nextGate - 1],
        x = px(gateX(race, g), w),
        y = py(g.z, race, h),
        sw = (g.width * w * 2) / WORLD_WIDTH;
      c.save();
      c.globalAlpha = 1 - age / 0.16;
      c.drawImage(ribbon, x - sw / 2, y - age * 80, sw, 12);
      c.restore();
    }
    const impact = now - this.hitAt,
      launch = now - this.launchAt,
      surge = now - this.surgeAt;
    if (impact < 0.23 || (!reduced && (launch < 0.09 || surge < 0.06))) {
      c.save();
      c.strokeStyle = impact < 0.23 ? '#ffc194' : '#d9f6ec';
      c.lineWidth = 2.5;
      const radius = impact < 0.23 ? 8 + (reduced ? 0 : impact * 60) : 8;
      c.beginPath();
      c.ellipse(
        boatX + (impact < 0.23 ? Math.sign(race.x) * 12 : 0),
        boatY,
        radius,
        radius * 0.65,
        0,
        0,
        Math.PI * 2,
      );
      c.stroke();
      c.restore();
    }
  }
  dispose() {
    this.disposed = true;
    this.plate.onload = null;
    this.relief?.dispose();
    this.canvas.remove();
  }
}
