import {
  fishX,
  hazardX,
  current,
  SPECIES,
  REGION_RULES,
  type Expedition,
  type Shape,
} from './rules';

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
export function bathysphere() {
  const rivets = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8;
    return `<circle cx="${200 + Math.sin(a) * 178}" cy="${200 + Math.cos(a) * 178}" r="3" fill="${LUT.accent}"/>`;
  }).join('');
  return `<svg class="bathysphere" viewBox="0 0 400 400" aria-hidden="true"><defs><radialGradient id="sonar"><stop stop-color="${LUT.accent}" stop-opacity=".14"/><stop offset="1" stop-color="${LUT.bg}"/></radialGradient><clipPath id="glass"><circle cx="200" cy="200" r="157"/></clipPath></defs><circle cx="200" cy="200" r="190" fill="${LUT.surface}" stroke="${LUT.accent}" stroke-opacity=".35" stroke-width="2"/>${rivets}<circle cx="200" cy="200" r="162" fill="${LUT.bg}" stroke="${LUT.accent}" stroke-width="2"/><g clip-path="url(#glass)"><circle cx="200" cy="200" r="158" fill="url(#sonar)"/><g stroke="${LUT.accent}" fill="none" opacity=".15"><circle cx="200" cy="205" r="58"/><circle cx="200" cy="205" r="109"/><path d="M40 205h320M200 40v320"/></g><path d="M57 334 94 280l11 44 31-20 23 48M248 354l33-52 18 27 16-61 36 67" fill="${LUT.surface}"/><path d="M200 38v91" stroke="${LUT.accent}" stroke-width="3"/><path d="M192 127h16l8 14h-32zM164 151h72v12h-72z" fill="${LUT.accent}"/><circle cx="200" cy="202" r="54" fill="${LUT.accent}"/><path d="M149 197h102M152 221h96M176 151v102M224 151v102" stroke="${LUT.bg}" stroke-width="2" opacity=".45"/><circle cx="200" cy="201" r="32" fill="${LUT.bg}" stroke="${LUT.ink}" stroke-width="2"/><circle cx="200" cy="201" r="23" fill="${LUT.surface}"/><path d="m183 205 17-20 17 20M200 184v31" fill="none" stroke="${LUT.accent}" stroke-width="3"/><path d="M171 251v17h58v-17" stroke="${LUT.accent}" stroke-width="5" fill="none"/><path d="m148 213-26 15 26 15m104-30 26 15-26 15" fill="${LUT.accent}"/><g fill="${LUT.ink}"><path d="M81 148q20-18 40 0-20 18-40 0l-10 8v-16z"/><path d="M279 276q20-18 40 0-20 18-40 0l-10 8v-16z"/></g><g stroke="${LUT.ink}" opacity=".4" fill="none"><circle cx="247" cy="119" r="5"/><circle cx="235" cy="94" r="3"/><circle cx="264" cy="81" r="2"/></g></g><path d="M180 385h40" stroke="${LUT.accent}" stroke-width="3"/></svg>`;
}
function specimen(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  shape: Shape,
  color: string,
  scale = 1,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (shape === 'ray') {
    ctx.moveTo(-26, 0);
    ctx.quadraticCurveTo(0, -30, 26, 0);
    ctx.quadraticCurveTo(8, 5, 0, 15);
    ctx.quadraticCurveTo(-8, 5, -26, 0);
  } else if (shape === 'eel') {
    ctx.moveTo(-26, 2);
    ctx.bezierCurveTo(-6, -19, 7, 17, 29, -5);
    ctx.lineTo(27, 4);
    ctx.bezierCurveTo(7, 26, -4, -10, -26, 9);
  } else if (shape === 'orb') {
    ctx.arc(0, 0, 17, Math.PI, 0);
    ctx.lineTo(17, 7);
    ctx.lineTo(-17, 7);
    for (let n = -12; n <= 12; n += 8) {
      ctx.moveTo(n, 7);
      ctx.quadraticCurveTo(n + 8, 18, n, 26);
    }
  } else if (shape === 'crab') {
    ctx.ellipse(0, 0, 18, 12, 0, 0, 7);
    for (const n of [-1, 1]) {
      ctx.moveTo(n * 12, 0);
      ctx.lineTo(n * 28, -11);
      ctx.lineTo(n * 24, -22);
      ctx.moveTo(n * 12, 6);
      ctx.lineTo(n * 28, 16);
    }
  } else if (shape === 'crown') {
    ctx.moveTo(-25, 7);
    ctx.lineTo(-22, -17);
    ctx.lineTo(-9, -7);
    ctx.lineTo(0, -24);
    ctx.lineTo(10, -7);
    ctx.lineTo(24, -17);
    ctx.lineTo(25, 7);
    ctx.quadraticCurveTo(0, 22, -25, 7);
  } else {
    ctx.moveTo(-25, 0);
    ctx.quadraticCurveTo(-3, -19, 24, 0);
    ctx.quadraticCurveTo(-3, 19, -25, 0);
    ctx.lineTo(-34, -11);
    ctx.lineTo(-34, 11);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = LUT.bg;
  ctx.beginPath();
  ctx.arc(9, -3, 2.5, 0, 7);
  ctx.fill();
  ctx.strokeStyle = LUT.bg;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-10, -5);
  ctx.lineTo(-7, 7);
  ctx.stroke();
  ctx.restore();
}
export function paintSea(
  canvas: HTMLCanvasElement,
  r: Expedition,
  opts: { guided: boolean; pressed: boolean; preview: number | null; quiet: boolean; time: number },
) {
  const box = canvas.getBoundingClientRect(),
    ctx = canvas.getContext('2d')!,
    dpr = Math.min(devicePixelRatio, 2);
  if (
    canvas.width !== Math.round(box.width * dpr) ||
    canvas.height !== Math.round(box.height * dpr)
  ) {
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const w = box.width,
    h = box.height,
    hy = h * 0.48,
    scale = h / 65;
  ctx.fillStyle = LUT.bg;
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w / 2, hy, 0, w / 2, hy, w * 0.65);
  glow.addColorStop(0, LUT.surface);
  glow.addColorStop(1, LUT.bg);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  // Sonar rings, surveyed depth ticks and rock silhouettes share the same five pigments.
  ctx.strokeStyle = LUT.accent;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.1;
  for (const radius of [w * 0.25, w * 0.48, w * 0.72]) {
    ctx.beginPath();
    ctx.arc(w / 2, hy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let n = 0; n < 14; n++) {
    const y = (((n * 48 - r.depth * scale) % h) + h) % h;
    ctx.strokeStyle = LUT.ink;
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(n % 3 === 0 ? 20 : 10, y);
    ctx.moveTo(w, y);
    ctx.lineTo(w - 8, y);
    ctx.stroke();
    const depth = r.depth + (y - hy) / scale;
    if (n % 3 === 0 && y > 45 && depth >= 0) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = LUT.ink;
      ctx.font = '11px ui-monospace, monospace';
      ctx.fillText(`${Math.floor(depth)}`, 7, y - 6);
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = LUT.surface;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side === 1 ? w : 0, 0);
    ctx.scale(side === 1 ? -1 : 1, 1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let n = 0; n <= 12; n++)
      ctx.lineTo(7 + Math.sin(n * 5 + r.region) * 9 + (n % 4) * 5, (n * h) / 12);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.restore();
  }
  for (let n = 0; n < 14; n++) {
    const y = (n * 57 + (opts.quiet ? 0 : r.tick * 1.2)) % h,
      x = 35 + ((n * 71) % Math.max(1, w - 70));
    ctx.strokeStyle = LUT.ink;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + current(r) * 700 + 5, y - 3);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const sonar = (r.region === 4 ? 15 : 35) * r.gear.vision,
    nextFish = r.fish.find((f) => !f.taken && f.depth >= r.depth);
  for (const f of r.fish) {
    const y = hy + (f.depth - r.depth) * scale;
    if (f.taken || y < 35 || y > h - 15 || Math.abs(f.depth - r.depth) > sonar) continue;
    const x = fishX(r, f) * w,
      s = SPECIES[f.species];
    if (f === nextFish && r.phase === 'descent') {
      ctx.strokeStyle = LUT.accent;
      ctx.globalAlpha = opts.guided ? 0.8 : 0.3;
      ctx.lineWidth = 1.5;
      const pulse = opts.quiet ? 0 : Math.sin(opts.time / 240) * 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(x, y, 34 + pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      if (opts.guided) {
        ctx.setLineDash([3, 7]);
        ctx.beginPath();
        ctx.moveTo(r.line * w, hy + 28);
        ctx.quadraticCurveTo(x, hy + 25, x, y - 38);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    specimen(
      ctx,
      x,
      y,
      s.shape,
      s.shape === 'eel' || s.shape === 'crown' ? LUT.accent : LUT.ink,
      0.8,
    );
  }
  const hx = hazardX(r) * w;
  if (!opts.guided) {
    ctx.strokeStyle = LUT.alert;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx - 16, hy + 22);
    ctx.lineTo(hx - 7, hy + 6);
    ctx.lineTo(hx, hy + 15);
    ctx.lineTo(hx + 8, hy - 4);
    ctx.lineTo(hx + 19, hy + 22);
    ctx.stroke();
  }
  if (opts.preview !== null) {
    const px = opts.preview * w;
    ctx.strokeStyle = LUT.ink;
    ctx.globalAlpha = 0.65;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(px, 40);
    ctx.lineTo(px, h - 40);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, hy, r.gear.radius * w, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  const x = r.line * w;
  ctx.strokeStyle = LUT.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.quadraticCurveTo(x + current(r) * 500, hy * 0.6, x, hy);
  ctx.stroke();
  ctx.save();
  ctx.translate(x, hy);
  ctx.scale(opts.pressed ? 1.12 : 1, opts.pressed ? 1.12 : 1);
  const halo = ctx.createRadialGradient(0, 0, 5, 0, 0, 45);
  halo.addColorStop(0, '#e09f3e35');
  halo.addColorStop(1, '#e09f3e00');
  ctx.fillStyle = halo;
  ctx.fillRect(-45, -45, 90, 90);
  ctx.fillStyle = LUT.bg;
  ctx.strokeStyle = LUT.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r.gear.radius * w, 0, 7);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(0, 5);
  ctx.arc(6, 5, 6, Math.PI, 0, true);
  ctx.lineTo(12, 0);
  ctx.lineTo(8, 3);
  ctx.stroke();
  ctx.restore();
  ctx.font = '600 11px ui-monospace, monospace';
  ctx.fillStyle = LUT.accent;
  ctx.fillText(
    r.phase === 'ascent'
      ? '↑ ASCENT'
      : r.phase === 'lost'
        ? 'LINE LOST'
        : r.phase === 'landed'
          ? 'AT SURFACE'
          : '↓ DESCENT',
    18,
    27,
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = LUT.ink;
  ctx.globalAlpha = 0.6;
  ctx.fillText(`${REGION_RULES[r.region].depth} M`, w - 18, 27);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}
