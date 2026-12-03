import { tileAt, visible, type Pos, type Run } from './rules';

const PAL = {
  bg: '#0f1215',
  fog: '#14181d',
  surface: '#1e242b',
  floor: '#1a2027',
  bevel: '#353f4b',
  shadow: '#07090b',
  ink: '#d8dde3',
  accent: '#92c47d',
  alert: '#e06c50',
} as const;

const terrainColors: Record<string, string> = {
  floor: PAL.floor,
  stairs: '#252d36',
  trap: '#281d1d',
  chest: '#232a32',
  shop: '#232a32',
  shrine: '#1e2b26',
  secret: '#202b24',
  water: '#17222b',
  ash: '#291e1d',
  mirror: '#28313a',
  briar: '#1b2720',
  door: '#262b33',
};

export type PaintOptions = {
  previewPos?: Pos | null;
  onboarding?: boolean;
  hintPos?: Pos | null;
  pulse?: number;
};

export function paintDungeon(canvas: HTMLCanvasElement, r: Run, opts: PaintOptions = {}) {
  const size = 40;
  const w = r.width * size;
  const h = r.height * size;
  const dpr = Math.min(3, devicePixelRatio || 1);
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const c = canvas.getContext('2d')!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.imageSmoothingEnabled = false;
  c.fillStyle = PAL.bg;
  c.fillRect(0, 0, w, h);

  const pulse = opts.pulse ?? 0.5;
  const cell = (x: number, y: number) => {
    const at = { x, y };
    const current = visible(r, at);
    const seen = current || r.discovered.includes(`map-${r.floor}-${x}-${y}`);
    const t = tileAt(r, at);
    const px = x * size;
    const py = y * size;

    c.fillStyle = !seen ? PAL.fog : t === 'wall' ? PAL.surface : (terrainColors[t] ?? PAL.floor);
    c.fillRect(px + 1, py + 1, size - 2, size - 2);
    if (!seen) return;

    c.globalAlpha = current ? 1 : 0.35;

    if (t === 'wall') {
      c.fillStyle = PAL.bevel;
      c.fillRect(px + 1, py + 1, size - 2, 4);
      c.fillStyle = PAL.bg;
      c.fillRect(px + 19, py + 8, 2, 18);
      c.fillRect(px + 1, py + 28, size - 2, 3);
      c.globalAlpha = 1;
      return;
    }

    // Subtle stone flagstone grain
    c.fillStyle = 'rgba(216, 221, 227, 0.04)';
    c.fillRect(px + 4 + ((x * 7 + y * 13) % 13), py + 7 + ((x * 3 + y * 7) % 17), 10, 3);

    c.strokeStyle = PAL.bevel;
    c.lineWidth = 2;

    if (t === 'stairs') {
      const open = r.bossDefeated;
      for (let i = 0; i < 5; i++) {
        c.fillStyle = i % 2 === 0 ? (open ? PAL.accent : PAL.ink) : PAL.surface;
        c.fillRect(px + 7 + i * 2, py + 6 + i * 6, 26 - i * 3, 4);
      }
      if (open) {
        c.strokeStyle = PAL.accent;
        c.strokeRect(px + 3, py + 3, 34, 34);
      }
    } else if (t === 'chest') {
      c.fillStyle = PAL.surface;
      c.fillRect(px + 8, py + 14, 24, 17);
      c.fillStyle = PAL.accent;
      c.fillRect(px + 8, py + 11, 24, 6);
      c.fillStyle = PAL.ink;
      c.fillRect(px + 18, py + 15, 4, 8);
      c.strokeStyle = PAL.ink;
      c.strokeRect(px + 8, py + 11, 24, 20);
    } else if (t === 'trap') {
      c.fillStyle = PAL.alert;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(px + 7 + i * 9, py + 29);
        c.lineTo(px + 11 + i * 9, py + 16);
        c.lineTo(px + 15 + i * 9, py + 29);
        c.fill();
      }
    } else if (t === 'shrine') {
      c.fillStyle = PAL.accent;
      c.fillRect(px + 17, py + 7, 6, 23);
      c.fillRect(px + 10, py + 14, 20, 5);
      c.fillStyle = PAL.ink;
      c.fillRect(px + 7, py + 31, 26, 4);
    } else if (t === 'shop') {
      c.fillStyle = PAL.ink;
      c.fillRect(px + 7, py + 9, 26, 7);
      c.fillStyle = PAL.alert;
      c.fillRect(px + 7, py + 16, 26, 15);
      c.fillStyle = PAL.accent;
      c.fillRect(px + 14, py + 20, 12, 4);
    } else if (t === 'water') {
      c.strokeStyle = PAL.ink;
      c.globalAlpha = current ? 0.55 : 0.25;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(px + 5, py + 10 + i * 9);
        c.lineTo(px + 17, py + 14 + i * 9);
        c.lineTo(px + 34, py + 10 + i * 9);
        c.stroke();
      }
    } else if (t === 'briar') {
      c.strokeStyle = PAL.accent;
      c.beginPath();
      c.moveTo(px + 7, py + 30);
      c.lineTo(px + 28, py + 9);
      c.moveTo(px + 15, py + 21);
      c.lineTo(px + 9, py + 11);
      c.moveTo(px + 23, py + 16);
      c.lineTo(px + 32, py + 23);
      c.stroke();
    } else if (t === 'ash') {
      c.fillStyle = PAL.alert;
      c.fillRect(px + 11, py + 24, 6, 4);
      c.fillRect(px + 24, py + 12, 4, 5);
      c.fillRect(px + 18, py + 17, 6, 4);
    } else if (t === 'mirror') {
      c.fillStyle = PAL.bevel;
      c.fillRect(px + 10, py + 7, 20, 27);
      c.fillStyle = PAL.ink;
      c.fillRect(px + 14, py + 10, 3, 18);
    } else if (t === 'door') {
      c.fillStyle = PAL.bevel;
      c.fillRect(px + 7, py + 4, 26, 32);
      c.fillStyle = PAL.bg;
      c.fillRect(px + 16, py + 16, 8, 12);
      c.fillStyle = PAL.alert;
      c.fillRect(px + 24, py + 19, 3, 4);
    } else if (t === 'secret') {
      c.fillStyle = PAL.accent;
      c.fillRect(px + 18, py + 18, 4, 4);
    }

    c.globalAlpha = 1;
  };

  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      cell(x, y);
    }
  }

  // Diegetic frame-1 onboarding affordance: pulse valid adjacent tiles
  if (opts.onboarding) {
    const dirs = [
      { x: 0, y: -1 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
      { x: 1, y: 0 },
    ];
    for (const d of dirs) {
      const tx = r.player.x + d.x;
      const ty = r.player.y + d.y;
      if (tx < 0 || tx >= r.width || ty < 0 || ty >= r.height) continue;
      if (tileAt(r, { x: tx, y: ty }) === 'wall') continue;
      const isHint = opts.hintPos && opts.hintPos.x === tx && opts.hintPos.y === ty;
      c.save();
      c.strokeStyle = PAL.accent;
      c.lineWidth = isHint ? 2.5 : 1.5;
      c.globalAlpha = isHint ? 0.55 + pulse * 0.4 : 0.25 + pulse * 0.25;
      c.strokeRect(tx * size + 4, ty * size + 4, size - 8, size - 8);
      c.restore();
    }
  }

  // Live target preview reticle on pointerdown
  if (opts.previewPos) {
    const { x, y } = opts.previewPos;
    const hasEnemy = r.enemies.some((e) => e.x === x && e.y === y);
    const t = tileAt(r, opts.previewPos);
    if (t !== 'wall') {
      const px = x * size;
      const py = y * size;
      c.save();
      c.strokeStyle = hasEnemy || t === 'trap' ? PAL.alert : PAL.accent;
      c.lineWidth = 2.5;
      c.strokeRect(px + 3, py + 3, size - 6, size - 6);
      c.fillStyle = hasEnemy || t === 'trap' ? 'rgba(224, 108, 80, 0.16)' : 'rgba(146, 196, 125, 0.16)';
      c.fillRect(px + 3, py + 3, size - 6, size - 6);
      c.restore();
    }
  }

  // Enemies
  for (const e of r.enemies) {
    if (!visible(r, e)) continue;
    const x = e.x * size;
    const y = e.y * size;
    const boss = e.behavior.startsWith('boss-');

    c.fillStyle = PAL.shadow;
    c.beginPath();
    c.ellipse(x + 20, y + 33, 14, 5, 0, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = boss
      ? PAL.alert
      : e.behavior === 'reflect' || e.behavior === 'ray'
        ? PAL.ink
        : e.behavior.includes('fire')
          ? PAL.alert
          : PAL.bevel;
    c.fillRect(x + (boss ? 6 : 10), y + 12, boss ? 28 : 20, boss ? 20 : 16);
    c.fillRect(x + 8, y + 8, 5, 10);
    c.fillRect(x + 27, y + 8, 5, 10);

    // Eyes
    c.fillStyle = boss || e.behavior.includes('fire') ? PAL.ink : PAL.alert;
    c.fillRect(x + 14, y + 17, 4, 4);
    c.fillRect(x + 23, y + 17, 4, 4);

    // Mouth
    c.fillStyle = PAL.bg;
    c.fillRect(x + 16, y + 25, 8, 3);

    // HP bar
    c.fillStyle = PAL.bg;
    c.fillRect(x + 5, y + 35, 30, 4);
    c.fillStyle = PAL.alert;
    c.fillRect(x + 5, y + 35, 30 * Math.max(0, e.hp / e.maxHp), 4);

    // Telegraphed ranged aim
    if (e.aim) {
      c.strokeStyle = PAL.alert;
      c.lineWidth = 2;
      c.strokeRect(e.aim.x * size + 3, e.aim.y * size + 3, 34, 34);
      c.beginPath();
      c.moveTo(e.aim.x * size + 12, e.aim.y * size + 12);
      c.lineTo(e.aim.x * size + 28, e.aim.y * size + 28);
      c.moveTo(e.aim.x * size + 28, e.aim.y * size + 12);
      c.lineTo(e.aim.x * size + 12, e.aim.y * size + 28);
      c.stroke();
    }
  }

  // Player
  const px = r.player.x * size;
  const py = r.player.y * size;
  // Lantern radial aura
  const auraRadius = r.player.light <= 12 ? 32 : 46;
  const grad = c.createRadialGradient(px + 20, py + 20, 4, px + 20, py + 20, auraRadius);
  grad.addColorStop(0, r.player.light <= 12 ? 'rgba(224, 108, 80, 0.22)' : 'rgba(146, 196, 125, 0.22)');
  grad.addColorStop(1, 'rgba(15, 18, 21, 0)');
  c.fillStyle = grad;
  c.fillRect(px - 28, py - 28, 96, 96);

  c.fillStyle = PAL.shadow;
  c.beginPath();
  c.ellipse(px + 20, py + 33, 15, 5, 0, 0, Math.PI * 2);
  c.fill();

  // Cloak (cinder ember)
  c.fillStyle = PAL.alert;
  c.beginPath();
  c.moveTo(px + 20, py + 9);
  c.lineTo(px + 7, py + 33);
  c.lineTo(px + 31, py + 33);
  c.closePath();
  c.fill();

  // Face / Hood
  c.fillStyle = PAL.ink;
  c.fillRect(px + 14, py + 7, 12, 11);
  c.fillStyle = PAL.surface;
  c.fillRect(px + 12, py + 5, 16, 5);

  // Lantern (pale lichen)
  c.fillStyle = PAL.accent;
  c.fillRect(px + 29, py + 17, 6, 9);
  c.fillStyle = PAL.ink;
  c.fillRect(px + 31, py + 19, 2, 4);

  // Staff / Blade
  c.fillStyle = PAL.ink;
  c.fillRect(px + 5, py + 15, 3, 18);
}

export const entranceArt = `<svg viewBox="0 0 400 220" aria-hidden="true">
  <rect width="400" height="220" fill="#0f1215"/>
  <rect x="20" y="0" width="360" height="220" fill="#1e242b"/>
  <path fill="#14181d" d="M74 220V108Q74 22 200 22Q326 22 326 108V220Z"/>
  <path fill="#353f4b" d="M104 220V114Q104 48 200 48Q296 48 296 114V220Z"/>
  <path fill="#0f1215" d="M126 220V122Q126 68 200 68Q274 68 274 122V220Z"/>
  <rect x="28" y="156" width="46" height="10" fill="#353f4b"/>
  <rect x="326" y="156" width="46" height="10" fill="#353f4b"/>
  <path fill="#e06c50" d="M38 154Q24 130 51 114Q72 132 62 154ZM338 154Q324 130 351 114Q372 132 362 154Z"/>
  <circle cx="232" cy="182" r="28" fill="#92c47d" opacity="0.16"/>
  <path fill="#e06c50" d="M174 220L188 164H212L226 220Z"/>
  <rect x="189" y="148" width="22" height="18" fill="#d8dde3"/>
  <rect x="185" y="144" width="30" height="6" fill="#353f4b"/>
  <rect x="223" y="172" width="12" height="18" fill="#92c47d"/>
  <rect x="226" y="176" width="6" height="8" fill="#d8dde3"/>
  <rect x="166" y="160" width="4" height="58" fill="#d8dde3"/>
</svg>`;
