import { current, hazardX, SPECIES, REGION_RULES, type Expedition } from './rules';
import { drawPlates, positions, sightings, type View } from './sea';
export const LUT = {
  bg: '#071622',
  surface: '#0f273a',
  ink: '#e2eef4',
  accent: '#e09f3e',
  alert: '#ff4d4d',
};
export const icon = (name: 'pause' | 'arrow' | 'hook' | 'wave' | 'gear' | 'back') => {
  const paths = {
    pause: '<path d="M9 5v14M15 5v14"/>',
    arrow: '<path d="M12 4v15m-6-6 6 6 6-6"/>',
    hook: '<path d="M12 3v12a5 5 0 0 0 10 0v-4l-4 3M9 3h6"/>',
    wave: '<path d="M3 9q4-5 9 0t9 0M3 16q4-5 9 0t9 0"/>',
    gear: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
    back: '<path d="m14 5-7 7 7 7"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
};
export const hand = `<svg viewBox="0 0 64 72" fill="none" aria-hidden="true"><path d="M24 37V14a5 5 0 0 1 10 0v18l3-4a5 5 0 0 1 8 3 5 5 0 0 1 8 4 5 5 0 0 1 7 5v11c0 12-10 18-21 17-8 0-13-5-17-12L12 42a5 5 0 0 1 8-6l4 4" fill="${LUT.bg}" stroke="${LUT.ink}" stroke-width="2.5"/><path d="M29 2v4M15 6l4 5M43 6l-4 5" stroke="${LUT.accent}" stroke-width="2.5"/></svg>`;
export const bathysphere = () =>
  '<img class="bathysphere" src="./plates/bathysphere.svg" alt="Etched brass diving sphere with twin observation windows">';
export function paintSea(canvas: HTMLCanvasElement, r: Expedition, v: View) {
  const box = canvas.getBoundingClientRect(),
    w = box.width,
    h = box.height;
  if (w < 1 || h < 1) return;
  drawPlates(canvas, r, v, w, h);
  const c = canvas.getContext('2d')!,
    dpr = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  const pose = positions(r, v),
    hy = h * 0.48,
    x = pose.line * w;
  const radius = r.gear.radius * w;
  const arc = (cx: number, cy: number, rad: number, start = 0, end = Math.PI * 2) => {
    c.beginPath();
    c.arc(cx, cy, rad, start, end);
    c.stroke();
  };
  c.font = '10px ui-monospace, monospace';
  c.textAlign = 'left';
  c.strokeStyle = LUT.ink;
  c.fillStyle = LUT.ink;
  const unit = h / 65;
  for (let d = Math.floor((pose.depth - 32) / 2) * 2; d < pose.depth + 35; d += 2) {
    const y = hy + (d - pose.depth) * unit;
    if (d < 0 || y < 40 || y > h - 9) continue;
    c.globalAlpha = 0.45;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(d % 10 === 0 ? 13 : 5, y);
    c.stroke();
    if (d % 10 === 0) {
      c.globalAlpha = 0.8;
      c.fillText(String(d), 5, y - 4);
    }
  }
  c.globalAlpha = 1;
  const flow = current(r);
  c.save();
  c.strokeStyle = LUT.ink;
  c.globalAlpha = 0.28;
  c.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const y = ((h * (i + 0.33)) / 6 + (v.quiet ? 0 : pose.depth * 0.5)) % h,
      x = w * (0.24 + ((i * 29) % 53) * 0.01);
    const dx = Math.sign(flow || 1) * (4 + Math.abs(flow) * 210);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + dx, y);
    c.lineTo(x + dx - Math.sign(dx) * 3, y - 2);
    c.stroke();
  }
  c.restore();
  if (!v.guided && r.phase === 'descent') {
    const hx = hazardX(r) * w;
    c.save();
    c.translate(hx, hy);
    c.lineWidth = 2;
    c.strokeStyle = LUT.alert;
    c.fillStyle = '#071622bb';
    c.beginPath();
    c.moveTo(-20, 17);
    c.lineTo(-11, 5);
    c.lineTo(-12, -5);
    c.lineTo(-5, 2);
    c.lineTo(4, -13);
    c.lineTo(6, -1);
    c.lineTo(14, -7);
    c.lineTo(11, 7);
    c.lineTo(21, 17);
    c.closePath();
    c.fill();
    c.stroke();
    c.globalAlpha = 0.7;
    c.setLineDash([2, 4]);
    c.beginPath();
    c.moveTo(-w * 0.08, 20);
    c.lineTo(w * 0.08, 20);
    c.stroke();
    c.restore();
  }
  const first = sightings(r).find((f) => f.depth >= r.depth);
  if (first && r.phase === 'descent') {
    const fx = pose.fish(first) * w,
      fy = hy + (first.depth - pose.depth) * unit;
    if (fy < h - 15) {
      const size = Math.max(21, Math.min(31, w * 0.066));
      c.strokeStyle = LUT.ink;
      c.globalAlpha = v.guided ? 0.9 : 0.45;
      c.lineWidth = 1.2;
      for (let j = 0; j < 4; j++)
        arc(fx, fy, size, (j * Math.PI) / 2 + 0.24, (j * Math.PI) / 2 + 0.85);
      if (v.guided || v.pressed) {
        const label = SPECIES[first.species].name;
        c.font = '600 11px system-ui, sans-serif';
        const len = c.measureText(label).width + 14;
        const lx =
          fx > w * 0.53 ? Math.max(4, fx - size - len - 4) : Math.min(w - len - 4, fx + size + 4);
        const ly = Math.min(h - 22, Math.max(42, fy - 12));
        c.globalAlpha = 0.88;
        c.fillStyle = LUT.bg;
        c.fillRect(lx, ly, len, 20);
        c.globalAlpha = 1;
        c.fillStyle = LUT.ink;
        c.fillText(label, lx + 7, ly + 14);
      }
    }
  }
  c.globalAlpha = 1;
  c.lineWidth = 1.4;
  c.strokeStyle = LUT.accent;
  c.beginPath();
  c.moveTo(w * 0.5, -4);
  c.quadraticCurveTo(x + flow * 550, hy * 0.56, x, hy - 8);
  c.stroke();
  if (v.preview !== null) {
    c.save();
    c.strokeStyle = LUT.ink;
    c.setLineDash([3, 5]);
    arc(v.preview * w, hy, radius);
    c.beginPath();
    c.moveTo(v.preview * w, 38);
    c.lineTo(v.preview * w, hy - radius - 2);
    c.stroke();
    c.restore();
  }
  c.fillStyle = '#e09f3e12';
  c.beginPath();
  c.arc(x, hy, radius, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = LUT.accent;
  c.lineWidth = v.pressed ? 2.8 : 1.6;
  arc(x, hy, radius);
  c.save();
  c.translate(x, hy);
  c.fillStyle = LUT.bg;
  c.beginPath();
  c.arc(0, 0, 10, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 2.7;
  c.beginPath();
  c.moveTo(0, -12);
  c.lineTo(0, 4);
  c.bezierCurveTo(0, 12, 11, 11, 10, 1);
  c.lineTo(7, 4);
  c.stroke();
  c.lineWidth = 1;
  arc(0, -10, 2.4);
  c.restore();
  c.fillStyle = LUT.ink;
  c.beginPath();
  c.arc(r.line * w, hy, 2.1, 0, Math.PI * 2);
  c.fill();
  c.font = '600 10px ui-monospace, monospace';
  c.fillStyle = '#071622dd';
  c.fillRect(7, 8, 83, 22);
  c.fillStyle = LUT.ink;
  c.fillText(
    { ascent: '↑ ASCENT', descent: '↓ DESCENT', lost: 'LINE LOST', landed: 'AT SURFACE' }[r.phase],
    14,
    23,
  );
  c.textAlign = 'right';
  c.fillText(REGION_RULES[r.region].depth + ' M', w - 12, 23);
  c.textAlign = 'left';
}
