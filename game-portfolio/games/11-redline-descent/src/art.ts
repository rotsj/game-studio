import { currentRoom, step, type Run } from './game';

// The manifest's complete LUT. Canvas and SVG share the same five pigments.
export const ink = {
  bg: '#12131a',
  steel: '#1f222e',
  chalk: '#f2f5f7',
  amber: '#feae34',
  red: '#e43b44',
};
export const icon = (name: string) => {
  const paths: Record<string, string> = {
    pause: '<path d="M8 5v14M16 5v14"/>',
    settings: '<path d="M4 7h16M4 17h16M8 4v6M16 14v6"/>',
    left: '<path d="m15 5-7 7 7 7"/>',
    right: '<path d="m9 5 7 7-7 7"/>',
    fire: '<path d="M12 2v4M12 18v4M2 12h4M18 12h4M8 8h8v8H8z"/>',
    down: '<path d="M12 3v17m-7-7 7 7 7-7"/>',
    gem: '<path d="m12 3 8 9-8 9-8-9zM4 12h16"/>',
    hand: '<path d="M8 13V5a2 2 0 0 1 4 0v7-3a2 2 0 0 1 4 0v3-1a2 2 0 0 1 4 0v6l-4 5H9l-6-8a2 2 0 0 1 3-2l2 2"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter" aria-hidden="true">${paths[name] ?? paths.down}</svg>`;
};
export const rigArt = `<svg class="rig-art" viewBox="0 0 400 300" aria-hidden="true">
<defs><pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v14" stroke="${ink.amber}" stroke-width="5"/></pattern></defs>
<path fill="${ink.steel}" d="M0 0h60v52H42v67h34v42H54v74h32v65H0zm400 0h-60v90h-22v72h28v60h-33v78h87z"/>
<g fill="url(#hatch)"><path d="M0 0h16v300H0zM384 0h16v300h-16z"/></g>
<g stroke="${ink.steel}" fill="none" stroke-width="2"><path d="M88 0v300M312 0v300M106 0v300M294 0v300M88 36h224M88 100h224M88 164h224M88 228h224M88 292h224"/></g>
<g fill="${ink.chalk}"><path d="M42 77h105v7H42zM263 146h83v7h-83zM54 248h110v7H54z"/></g>
<g fill="${ink.amber}"><path d="m129 58 7-9 7 9-7 9zm151 70 7-9 7 9-7 9zM91 240h7v4h-7zM106 240h7v4h-7z"/></g>
<path d="M200 6v44m-12-20v40m24-22v18" stroke="${ink.chalk}" stroke-width="2"/>
<g transform="translate(200 118)"><path fill="${ink.amber}" d="m-22-35 9-9h26l9 9v22h-44z"/><path fill="${ink.chalk}" d="M-24-15h48v37H12v15H2V25H-4v12h-10V22h-10z"/><path fill="${ink.bg}" d="M-15-30h34v12h-34zM-16-3h32v16h-32z"/><path fill="${ink.red}" d="M-7 9H7v43H-7z"/><path fill="${ink.amber}" d="m-12 57 12 27 12-27-12 7z"/><path d="M-31-8v23m62-23v23" stroke="${ink.amber}" stroke-width="8"/></g>
<g stroke="${ink.amber}" stroke-width="2"><path d="m166 116-21 7m89-7 21 7M184 181l-7 33m39-33 7 33M200 218v30"/></g>
<path fill="${ink.red}" d="m240 259 18-26 18 26h-10l-8-11-8 11zM62 179l19-14v28z"/>
<g fill="${ink.chalk}" font-family="monospace" font-size="9"><text x="115" y="282">↓  DEEP CORE / 3000 M</text><text x="28" y="26">01</text></g></svg>`;

type Effect = { kind: 'shot' | 'bank' | 'hurt' | 'combo'; until: number; text: string };
export class ShaftView {
  private context: CanvasRenderingContext2D;
  effect?: Effect;
  constructor(private canvas: HTMLCanvasElement) {
    this.context = canvas.getContext('2d')!;
  }
  flash(kind: Effect['kind'], text = '') {
    this.effect = { kind, text, until: performance.now() + 700 };
  }
  draw(r: Run, onboarding: boolean, steer: -1 | 0 | 1, reduced: boolean, now: number) {
    const c = this.context,
      W = this.canvas.clientWidth,
      H = this.canvas.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (this.canvas.width !== Math.round(W * dpr) || this.canvas.height !== Math.round(H * dpr)) {
      this.canvas.width = Math.round(W * dpr);
      this.canvas.height = Math.round(H * dpr);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = ink.bg;
    c.fillRect(0, 0, W, H);
    const room = currentRoom(r),
      left = 66,
      right = W - 66,
      span = right - left;
    const xx = (x: number) => left + 12 + (x / 100) * (span - 24);
    const yy = (y: number) => 64 + (y / (room.exit + 15)) * (H - 100);
    const rect = (x: number, y: number, w: number, h: number, color: string) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    const line = (x: number, y: number, x2: number, y2: number, color: string, width = 1) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x2, y2);
      c.stroke();
    };
    const poly = (points: number[], color: string) => {
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < points.length; i += 2)
        i ? c.lineTo(points[i], points[i + 1]) : c.moveTo(points[i], points[i + 1]);
      c.closePath();
      c.fill();
    };
    // Rail, rivet and cross-member silhouettes form the shaft, rather than a dashboard panel.
    rect(left - 9, 0, 7, H, ink.steel);
    rect(right + 2, 0, 7, H, ink.steel);
    for (let y = 16; y < H; y += 42) {
      line(left + 8, y, right - 8, y, ink.steel);
      rect(left - 8, y, 5, 5, ink.chalk);
      rect(right + 3, y, 5, 5, ink.chalk);
      line(left + 14, y, left + 14, y + 22, ink.steel);
      line(right - 14, y, right - 14, y + 22, ink.steel);
    }
    c.font = 'bold 10px ui-monospace, monospace';
    c.fillStyle = ink.chalk;
    c.fillText(`SHAFT ${String(r.room + 1).padStart(2, '0')}`, left + 14, 25);
    c.fillStyle = ink.amber;
    c.textAlign = 'right';
    c.fillText(room.guardian ? 'CORE LOCK' : '↓', right - 14, 25);
    c.textAlign = 'left';
    // A real simulation preview follows the held steer input, including recoil and landing.
    let predicted = r;
    if (onboarding || steer !== 0) {
      c.setLineDash([3, 5]);
      for (let i = 0; i < 14; i++) {
        const n = step(predicted, steer, false);
        if (n.room !== r.room || n.status !== 'play') break;
        line(xx(predicted.x), yy(predicted.y), xx(n.x), yy(n.y), ink.amber, 2);
        predicted = n;
        if (n.landings > r.landings) break;
      }
      c.setLineDash([]);
      const tx = xx(predicted.x),
        ty = yy(predicted.y);
      line(tx - 10, ty + 7, tx + 10, ty + 7, ink.amber, 2);
    }
    room.platforms.forEach((x, i) => {
      if (room.broken?.includes(i)) return;
      const px = xx(x),
        py = yy(34 + i * 34),
        collected = room.collected?.includes(i),
        half = span * 0.11;
      rect(px - half, py, half * 2, 5, collected ? ink.steel : ink.chalk);
      poly(
        [px - half, py + 5, px + half, py + 5, px + half - 8, py + 12, px - half + 8, py + 12],
        ink.steel,
      );
      if (!collected) {
        poly([px, py - 16, px + 5, py - 10, px, py - 4, px - 5, py - 10], ink.amber);
        for (let q = 0; q < 3; q++) rect(px - 11 + q * 8, py + 7, 5, 2, ink.amber);
      }
      if (onboarding && i === 0) {
        const grow = reduced ? 3 : 3 + Math.sin(now / 220) * 2;
        c.strokeStyle = ink.amber;
        c.lineWidth = 2;
        c.strokeRect(px - half - grow, py - 3, half * 2 + grow * 2, 18);
      }
      if (room.kind === 'crumble') line(px - 5, py, px + 4, py + 7, ink.red, 2);
    });
    room.hazards.forEach((y) => {
      const py = yy(y),
        x = xx(50);
      for (let i = -1; i <= 1; i++)
        poly([x + i * 15 - 7, py + 5, x + i * 15, py - 8, x + i * 15 + 7, py + 5], ink.red);
    });
    if (room.wind)
      for (let y = 100; y < H - 40; y += 104) {
        const x = room.wind > 0 ? left + 24 : right - 24,
          d = room.wind > 0 ? 1 : -1;
        line(x, y, x + d * 35, y, ink.amber);
        line(x + d * 35, y, x + d * 27, y - 5, ink.amber);
      }
    room.enemies.forEach((e) => {
      const x = xx(e.x),
        y = yy(e.y),
        boss = !!room.guardian && e.kind === 'guard',
        s = boss ? 18 : 10;
      poly(
        [x - s, y - s, x + s, y - s, x + s + 5, y, x + s, y + s, x - s, y + s, x - s - 5, y],
        ink.red,
      );
      rect(x - s + 3, y - 3, s * 2 - 6, 5, ink.bg);
      rect(x - 2, y - 2, 4, 3, ink.chalk);
      line(x - s - 5, y - 7, x - s - 10, y - 12, ink.red, 3);
      line(x + s + 5, y - 7, x + s + 10, y - 12, ink.red, 3);
      for (let i = 0; i < Math.ceil(e.hp); i++) rect(x - s + i * 5, y - s - 7, 3, 2, ink.chalk);
      if (onboarding) {
        const s2 = 22 + (reduced ? 0 : Math.sin(now / 240) * 3);
        for (const d of [-1, 1]) {
          line(x + d * s2, y - 5, x + d * s2, y + 18, ink.amber, 2);
          line(x + d * s2, y + 18, x + d * (s2 - 8), y + 18, ink.amber, 2);
        }
      }
    });
    const x = xx(r.x),
      y = yy(Math.max(-16, r.y)),
      eff = this.effect && this.effect.until > now ? this.effect : undefined;
    // Helmet, visor, gauntlets and recoil barrel read at thumb-scale.
    poly(
      [x - 10, y - 18, x - 5, y - 23, x + 7, y - 23, x + 12, y - 18, x + 12, y - 7, x - 10, y - 7],
      ink.amber,
    );
    rect(x - 6, y - 17, 16, 6, ink.bg);
    rect(x - 10, y - 5, 22, 17, ink.chalk);
    rect(x - 15, y - 2, 4, 13, ink.amber);
    rect(x + 13, y - 2, 4, 13, ink.amber);
    rect(x - 7, y + 11, 5, 9, ink.chalk);
    rect(x + 5, y + 11, 5, 9, ink.chalk);
    rect(x - 3, y + 3, 7, 23, ink.red);
    if (eff?.kind === 'shot') {
      poly([x - 6, y + 29, x, y + 44, x + 6, y + 29, x, y + 33], ink.amber);
      line(x, y + 47, x, y + 68, ink.chalk, 2);
    }
    if (onboarding) {
      c.setLineDash([2, 5]);
      line(x, y + 30, x, yy(44) - 22, ink.amber, 2);
      c.setLineDash([]);
    }
    const exitY = yy(room.exit);
    for (let i = 0; i < span; i += 18)
      poly(
        [left + i, exitY, left + i + 8, exitY, left + i + 16, exitY + 8, left + i + 8, exitY + 8],
        room.guardian ? ink.red : ink.amber,
      );
    if (eff?.text) {
      const ty = Math.max(42, Math.min(H - 28, y - 46));
      c.font = 'bold 14px ui-monospace, monospace';
      c.textAlign = 'center';
      const tw = c.measureText(eff.text).width + 18,
        tx = Math.max(left + tw / 2, Math.min(right - tw / 2, x));
      rect(tx - tw / 2, ty - 18, tw, 25, ink.bg);
      c.fillStyle = eff.kind === 'hurt' ? ink.red : ink.amber;
      c.fillText(eff.text, tx, ty);
      c.textAlign = 'left';
    }
  }
}
