import { courses, gateX, safeGateX, hazardX, type Race } from './rules';
import { projectSteering } from './steering';

export type RiverView = {
  target?: number | null;
  pressed?: boolean;
  ready?: boolean;
  reducedMotion?: boolean;
  clock?: number;
  surge?: boolean;
};

/** Primary, dependency-free illustrated river renderer; physics remains in rules.ts. */
export class CanvasRiver {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private width = 0;
  private height = 0;
  private lastGates = 0;
  private lastHull = 0;
  private gateFlash = -Infinity;
  private impactFlash = -Infinity;

  constructor(
    private host: HTMLElement,
    race: Race,
  ) {
    this.canvas.setAttribute('aria-label', 'Illustrated river race course');
    this.canvas.setAttribute('role', 'img');
    host.append(this.canvas);
    this.lastGates = race.gates;
    this.lastHull = race.hull;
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

  draw(race: Race, view: RiverView = {}) {
    this.resizeCanvas();
    const { width: w, height: h } = this;
    const c = this.ctx;
    const course = courses[race.course];
    const now = view.clock ?? performance.now() / 1000;
    const phase = view.reducedMotion ? 0 : now;
    if (race.gates > this.lastGates) this.gateFlash = now;
    if (race.hull < this.lastHull) this.impactFlash = now;
    this.lastGates = race.gates;
    this.lastHull = race.hull;
    const boatY = h * 0.79;
    const horizon = h * 0.055;
    const span = 112;
    // The physics uses a bank collision at ±1.74 (±1.64 while boosting). Project
    // those world co-ordinates directly so the painted cliff never lies inside it.
    const worldScale = (y: number) => w * (0.12 + (y / h) * 0.07);
    const px = (x: number, y = boatY) => w / 2 + x * worldScale(y);
    const py = (z: number) => boatY - ((z - race.z) / span) * (boatY - horizon);
    const scaleAt = (y: number) =>
      0.36 + 0.64 * Math.max(0, Math.min(1, (y - horizon) / (boatY - horizon)));
    const riverEdge = (y: number) => 1.91 * worldScale(y);

    c.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
    c.clearRect(0, 0, w, h);
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#405d52');
    sky.addColorStop(0.1, '#31564d');
    sky.addColorStop(0.26, '#244b46');
    sky.addColorStop(1, '#082f31');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);

    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(side < 0 ? 0 : w, 0);
      for (let y = 0; y <= h + 20; y += 18) {
        const edge = riverEdge(y);
        // Only move outward: the visual bank cannot steal playable water.
        const outward = 4 + Math.abs(Math.sin(y * 0.07 + side * 3) * 9 + Math.sin(y * 0.2) * 3);
        c.lineTo(w / 2 + side * (edge + outward), y);
      }
      c.lineTo(side < 0 ? 0 : w, h);
      c.closePath();
      c.fillStyle = '#163833';
      c.fill();
      c.strokeStyle = '#c4c6a9';
      c.lineWidth = 2;
      c.stroke();
      // Broken strata and stone facets sit entirely outside the physics boundary.
      for (let y = 18; y < h; y += 33) {
        const edge = w / 2 + side * (riverEdge(y) + 7);
        const depth = 18 + ((y * 7) % 22);
        c.fillStyle = y % 2 ? '#244b40' : '#305b4e';
        c.beginPath();
        c.moveTo(edge, y - 15);
        c.lineTo(edge + side * depth, y - 7);
        c.lineTo(edge + side * (depth + 12), y + 13);
        c.lineTo(edge + side * 5, y + 17);
        c.closePath();
        c.fill();
        c.strokeStyle = 'rgba(242,239,219,.35)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(edge + side * 3, y - 10);
        c.lineTo(edge + side * (depth - 2), y - 3);
        c.stroke();
      }
      c.globalAlpha = 1;
    }

    c.save();
    c.beginPath();
    c.moveTo(w / 2 - riverEdge(0), 0);
    c.lineTo(w / 2 + riverEdge(0), 0);
    c.lineTo(w / 2 + riverEdge(h), h);
    c.lineTo(w / 2 - riverEdge(h), h);
    c.closePath();
    c.clip();
    for (let i = -5; i <= 5; i++) {
      c.strokeStyle = i === 0 ? '#dce7c8' : 'rgba(202,224,199,.25)';
      c.lineWidth = i === 0 ? 2.5 : 1;
      c.setLineDash(i === 0 ? [12, 16] : [8, 18]);
      c.lineDashOffset = phase * (i === 0 ? 30 : 16);
      c.beginPath();
      for (let y = horizon; y <= h; y += 8) {
        const along = race.z + ((boatY - y) / (boatY - horizon)) * span;
        const seam = Math.sin(along * 0.035 + race.course * 0.7) * 0.65;
        const decoration = i === 0 ? 0 : i * 0.29 + Math.sin(along * 0.035 + i) * 0.16;
        const x = px(seam + decoration, y);
        y === horizon ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.stroke();
    }
    c.setLineDash([]);
    if (view.pressed && view.target !== null && view.target !== undefined) {
      const preview = projectSteering(race, view.target, view.surge);
      const end = preview.points.at(-1)!,
        aimY = py(end.z),
        tx = px(end.x, aimY);
      this.canvas.dataset.preview = preview.outcome;
      c.strokeStyle = '#f3ebc9';
      c.lineWidth = 2;
      c.setLineDash([4, 5]);
      c.beginPath();
      c.moveTo(px(race.x), boatY - 12);
      for (const point of preview.points.slice(1)) c.lineTo(px(point.x, py(point.z)), py(point.z));
      c.stroke();
      c.setLineDash([]);
      const danger = preview.outcome === 'miss' || preview.outcome === 'hit';
      c.strokeStyle = danger ? '#f06442' : '#f3ebc9';
      c.lineWidth = 2;
      c.beginPath();
      if (preview.outcome === 'clear') {
        c.moveTo(tx, aimY - 7);
        c.lineTo(tx + 7, aimY);
        c.lineTo(tx, aimY + 7);
        c.lineTo(tx - 7, aimY);
        c.closePath();
      } else if (danger) {
        c.moveTo(tx - 5, aimY - 5);
        c.lineTo(tx + 5, aimY + 5);
        c.moveTo(tx + 5, aimY - 5);
        c.lineTo(tx - 5, aimY + 5);
      } else c.arc(tx, aimY, 5, 0, Math.PI * 2);
      c.stroke();
    } else delete this.canvas.dataset.preview;
    for (const rock of course.rocks) {
      const y = py(rock.z);
      if (y < horizon - 12 || y > h + 18) continue;
      const s = scaleAt(y),
        x = px(rock.x, y);
      c.fillStyle = '#17352f';
      c.beginPath();
      c.ellipse(x, y, 12 * s, 8 * s, 0.3, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#c4c6a9';
      c.lineWidth = Math.max(1, s * 1.5);
      c.stroke();
    }
    for (const hazard of course.hazards) {
      const y = py(hazard.z);
      if (y < horizon - 20 || y > h + 24) continue;
      const s = scaleAt(y),
        x = px(hazardX(race, hazard), y);
      c.save();
      c.translate(x, y);
      if (hazard.kind === 'barge') {
        c.fillStyle = '#273e38';
        c.fillRect(-17 * s, -5 * s, 34 * s, 10 * s);
        c.fillStyle = '#f06442';
        c.fillRect(-12 * s, -10 * s, 24 * s, 6 * s);
      } else {
        c.fillStyle = hazard.kind === 'breaker' ? '#ecdfac' : '#f06442';
        c.beginPath();
        c.arc(0, 0, (hazard.kind === 'breaker' ? 10 : 5) * s, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#17352f';
        c.lineWidth = Math.max(1, s * 1.4);
        c.stroke();
      }
      c.restore();
    }
    const next = course.gates[race.nextGate];
    for (const gate of course.gates) {
      const y = py(gate.z);
      if (y < horizon - 20 || y > h + 30) continue;
      const s = scaleAt(y);
      const drawLane = (center: number, half: number, fast: boolean) => {
        const x = px(center, y),
          width = half * worldScale(y),
          active = gate === next,
          pulse = active && !view.reducedMotion ? 1 + Math.sin(phase * 6) * 0.12 : 1;
        c.strokeStyle = fast ? '#f06442' : '#eee7bd';
        c.lineWidth = Math.max(2, 3 * s * pulse);
        c.beginPath();
        c.moveTo(x - width, y + 13 * s);
        c.lineTo(x - width, y - 14 * s);
        c.moveTo(x + width, y + 13 * s);
        c.lineTo(x + width, y - 14 * s);
        c.stroke();
        c.fillStyle = fast ? '#f06442' : '#eee7bd';
        if (fast && gate.route) {
          c.beginPath();
          c.moveTo(x + 2 * s, y - 23 * s);
          c.lineTo(x - 7 * s, y - 9 * s);
          c.lineTo(x - s, y - 9 * s);
          c.lineTo(x - 2 * s, y + 2 * s);
          c.lineTo(x + 7 * s, y - 13 * s);
          c.lineTo(x + s, y - 13 * s);
          c.closePath();
          c.fill();
        } else if (fast) {
          c.beginPath();
          c.moveTo(x, y - 21 * s);
          c.lineTo(x + 7 * s, y - 10 * s);
          c.lineTo(x, y + 1 * s);
          c.lineTo(x - 7 * s, y - 10 * s);
          c.closePath();
          c.fill();
        } else {
          c.beginPath();
          c.arc(x, y - 10 * s, 5 * s, 0, Math.PI * 2);
          c.fill();
        }
        if (active) {
          c.globalAlpha = 0.25;
          c.beginPath();
          c.ellipse(x, y, width * 1.3, 18 * s * pulse, 0, 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = 1;
        }
      };
      if (gate.route) {
        drawLane(gateX(race, gate), gate.width, true);
        drawLane(safeGateX(race, gate), gate.safeWidth ?? 0.78, false);
      } else drawLane(gateX(race, gate), gate.width, true);
    }
    const finishY = py(course.length);
    if (finishY > horizon - 12 && finishY < h + 12) {
      const left = px(-1.72, finishY),
        right = px(1.72, finishY),
        tile = Math.max(4, (right - left) / 12);
      for (let row = 0; row < 2; row++)
        for (let column = 0; column < 12; column++) {
          c.fillStyle = (row + column) % 2 ? '#123b36' : '#f2efdb';
          c.fillRect(left + column * tile, finishY + row * tile, tile + 0.5, tile + 0.5);
        }
    }
    const gateRippleAge = now - this.gateFlash;
    if (!view.reducedMotion && gateRippleAge >= 0 && gateRippleAge < 0.42 && race.gates > 0) {
      const cleared = course.gates[race.nextGate - 1],
        y = py(cleared.z);
      if (y > horizon && y < h) {
        const x = px(gateX(race, cleared), y),
          radius = 10 + gateRippleAge * 68;
        c.strokeStyle = `rgba(242,239,219,${1 - gateRippleAge / 0.42})`;
        c.lineWidth = 2;
        c.beginPath();
        c.ellipse(x, y, radius, radius * 0.26, 0, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = `rgba(242,239,219,${0.65 - gateRippleAge})`;
        for (const offset of [-1, 1]) {
          c.beginPath();
          c.arc(x + offset * radius * 0.35, y - 7 - gateRippleAge * 22, 2, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    const boatX = px(race.x, boatY),
      lift = view.pressed ? 1.06 : 1;
    c.save();
    c.translate(boatX, boatY - (view.pressed ? 4 : 0));
    c.rotate(-race.velocity * 0.055);
    c.scale(lift, lift);
    c.fillStyle = 'rgba(2,20,20,.4)';
    c.beginPath();
    c.ellipse(0, 12, 25, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#dce7c8';
    c.lineWidth = race.boosting ? 4 : 2;
    c.beginPath();
    c.moveTo(-27, 8);
    c.quadraticCurveTo(-43, 16, -53, race.boosting ? 49 : 25);
    c.moveTo(24, 9);
    c.quadraticCurveTo(36, 15, 44, race.boosting ? 48 : 24);
    c.stroke();
    c.fillStyle = '#eee7bd';
    c.fillRect(-23, 2, 46, 5);
    c.fillStyle = '#f06442';
    c.beginPath();
    c.moveTo(0, -30);
    c.lineTo(-13, 16);
    c.lineTo(0, 22);
    c.lineTo(13, 16);
    c.closePath();
    c.fill();
    c.strokeStyle = '#17352f';
    c.lineWidth = 2;
    c.stroke();
    c.strokeStyle = '#ffd7a1';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(0, -25);
    c.lineTo(0, 14);
    c.moveTo(-8, 5);
    c.lineTo(8, 5);
    c.stroke();
    c.fillStyle = '#17352f';
    c.beginPath();
    c.ellipse(0, -6, 5, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#f2efdb';
    c.fillRect(-3, -2, 6, 3);
    c.restore();
    const impactAge = now - this.impactFlash;
    if (!view.reducedMotion && impactAge >= 0 && impactAge < 0.18) {
      c.fillStyle = `rgba(240,100,66,${0.28 * (1 - impactAge / 0.18)})`;
      c.fillRect(0, 0, w, h);
    }
    c.restore();
  }
  resize() {
    this.resizeCanvas();
  }
  dispose() {
    this.canvas.remove();
  }
}
