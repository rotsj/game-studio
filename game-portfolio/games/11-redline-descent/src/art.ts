import { currentRoom, step, type Run } from './game';

// Safety and instrument inks. The painted machinery has its own material palette.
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
type Point = { x: number; y: number };
type Kinetic = Point & { born: number; vx: number; vy: number; tile: number; life: number };
type Contact = Point & { born: number; family: number; boss: boolean };
const families = ['drone', 'mite', 'wisp', 'turret', 'leech', 'guard'];
const suits = ['brake', 'scout', 'drill'];
export const mineURL = (name: string) => new URL('./mine/' + name, document.baseURI).href;
function image(name: string) {
  const img = new Image();
  img.src = mineURL(name + '.webp');
  return img;
}
let actors: ReturnType<typeof loadActors> | undefined;
function loadActors() {
  const tier = (devicePixelRatio || 1) > 2 ? '4x' : '2x';
  return {
    rigs: image('rigs-' + tier),
    drones: image('drones-' + tier),
    guardians: image('guardians'),
    kit: image('hardware'),
  };
}
export function readyFlightArt() {
  actors ??= loadActors();
}
function cell(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cols: number,
  row: number,
  col: number,
  x: number,
  y: number,
  w: number,
  h = w,
) {
  if (!img.complete || !img.naturalWidth) return;
  const s = img.naturalWidth / cols;
  c.drawImage(img, col * s, row * s, s, s, x - w / 2, y - h / 2, w, h);
}
export class ShaftView {
  private c: CanvasRenderingContext2D;
  private biome = -1;
  private plates?: {
    image: HTMLImageElement;
    width: number;
    height: number;
    far: HTMLCanvasElement;
    wall: HTMLCanvasElement;
  };
  private idleFrame = '';

  private background?: HTMLImageElement;
  private shot = -Infinity;
  private movement?: { origin: Point; target: Run; at: number };

  private landed = -Infinity;
  private banked = false;
  private hurt = -Infinity;
  private tag = { text: '', born: -Infinity };
  private fragments: Kinetic[] = [];
  private contacts: Contact[] = [];
  private preview?: { run: Run; steer: number; points: Point[] };
  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d')!;
    readyFlightArt();
  }
  observe(before: Run, after: Run, reduced: boolean) {
    const now = performance.now();
    this.movement =
      !reduced &&
      before.room === after.room &&
      after.shots === before.shots &&
      after.landings === before.landings
        ? { origin: { x: before.x, y: before.y }, target: after, at: now }
        : undefined;
    const spray = (at: Point, amount: number, tile: number, life: number) => {
      if (reduced) return;
      for (let i = 0; i < amount; i++) {
        const angle = i * 2.4 + after.shots;
        const speed = 5 + (i % 5) * 3;
        const p = this.fragments.find((f) => now - f.born > f.life);
        const data = {
          x: at.x,
          y: at.y,
          born: now,
          tile,
          life,
          vx: speed * Math.cos(angle),
          vy: speed * Math.sin(angle) - 7,
        };
        if (p) Object.assign(p, data);
        else if (this.fragments.length < 96) this.fragments.push(data);
      }
    };
    if (after.shots > before.shots) {
      this.shot = now;
      spray(after, 5, 4, 120);
    }
    if (before.room !== after.room) return;
    if (after.landings > before.landings) {
      this.landed = now;
      this.banked = !!after.lastBank;
      this.tag = {
        text: after.lastBank ? '+' + after.lastBank + ' BANKED' : 'BELT RELOADED',
        born: now,
      };
      spray(after, 8, 5, 280);
    } else if (after.hp < before.hp || (after.roomDamage ?? 0) > (before.roomDamage ?? 0)) {
      this.hurt = now;
      this.tag = { text: before.cargo ? 'CARGO LOST' : 'HULL HIT', born: now };
      spray(after, 7, 6, 340);
    } else if ((after.combo ?? 0) > (before.combo ?? 0)) {
      this.tag = { text: after.kills > before.kills ? 'DRONE DOWN' : 'SHELF BYPASSED', born: now };
    }
    // Enemy order survives STEP. Match nearby members of the same family once
    // because hooks can shift a survivor 14 world units and wisps can drift.
    if (after.shots === before.shots) return;
    const remaining = currentRoom(after).enemies.slice();
    this.contacts = [];
    for (const e of currentRoom(before).enemies) {
      const match = remaining.findIndex(
        (n) => n.kind === e.kind && Math.abs(n.y - e.y) <= 14 && Math.abs(n.x - e.x) < 12,
      );
      const next = match < 0 ? undefined : remaining.splice(match, 1)[0];
      if (next && next.hp >= e.hp) continue;
      this.contacts.push({
        ...e,
        family: families.indexOf(e.kind),
        boss: !!currentRoom(before).guardian && e.kind === 'guard',
        born: now,
      });
      if (!next) spray(e, 12, 6, 320);
    }
  }
  private levelPlates(image: HTMLImageElement, width: number, height: number) {
    if (
      this.plates?.image === image &&
      this.plates.width === width &&
      this.plates.height === height
    )
      return this.plates;
    const far = document.createElement('canvas'),
      wall = document.createElement('canvas');
    far.width = wall.width = width;
    far.height = height + 70;
    wall.height = height;
    const crop = Math.min(1024, (width * 1024) / far.height);
    const context = far.getContext('2d')!;
    context.drawImage(image, (1024 - crop) * 0.46, 0, crop, 1024, 0, 0, width, far.height);
    context.fillStyle = 'rgba(18,19,26,.21)';
    context.fillRect(0, 0, width, far.height);
    wall.getContext('2d')!.drawImage(image, 1024, 0, 1024, 1024, 0, 0, width, height);
    return (this.plates = { image, width, height, far, wall });
  }
  private projected(r: Run, steer: -1 | 0 | 1) {
    if (this.preview?.run === r && this.preview.steer === steer) return this.preview.points;
    const points: Point[] = [r];
    let predicted = r;
    for (let i = 0; i < 14; i++) {
      const next = step(predicted, steer, false);
      if (next.room !== r.room || next.status !== 'play') break;
      points.push(next);
      predicted = next;
      if (next.landings > r.landings) break;
    }
    this.preview = { run: r, steer, points };
    return points;
  }
  draw(r: Run, onboarding: boolean, steer: -1 | 0 | 1, reduced: boolean, now: number) {
    const c = this.c,
      W = this.canvas.clientWidth,
      H = this.canvas.clientHeight;
    if (!W || !H || !actors) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (this.canvas.width !== Math.round(W * dpr) || this.canvas.height !== Math.round(H * dpr)) {
      this.canvas.width = Math.round(W * dpr);
      this.canvas.height = Math.round(H * dpr);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const room = currentRoom(r),
      b = room.biome;
    if (this.biome !== b) {
      this.biome = b;
      this.background = image('level-' + b);
    }
    if (onboarding && this.background?.complete && Object.values(actors).every((a) => a.complete)) {
      const idleFrame = [W, H, dpr, b, r.suit, reduced ? 'still' : Math.floor(now / 220) % 2].join(
        '/',
      );
      if (idleFrame === this.idleFrame) return;
      this.idleFrame = idleFrame;
    } else this.idleFrame = '';
    const compact = W <= 350,
      top = compact ? 81 : 0;
    const fieldH = H - top;
    const yScale = (fieldH - 54) / Math.min(179, room.exit + 15);
    const tween = this.movement?.target === r && !reduced ? this.movement : undefined;
    const blend = tween ? Math.min(1, Math.max(0, (now - tween.at) / 72)) : 1;
    const visualY = tween ? tween.origin.y + (r.y - tween.origin.y) * blend : r.y;
    const visualX = tween ? tween.origin.x + (r.x - tween.origin.x) * blend : r.x;
    const camera = Math.max(0, Math.min(room.exit - (fieldH - 67) / yScale + 12, visualY - 42));
    const rail = compact ? 29 : 53;
    const lane = W - 2 * rail;
    const xx = (x: number) => rail + (x / 100) * lane;
    const yy = (y: number) => top + 44 + (y - camera) * yScale;
    const visible = (y: number) => y > top - 42 && y < H + 42;
    const kit = (tile: number, x: number, y: number, w: number, h = w) =>
      cell(c, actors!.kit, 8, b, tile, x, y, w, h);
    const badge = (text: string, x: number, y: number, color: string) => {
      c.font = 'bold 12px "Redline Display", sans-serif';
      const width = Math.ceil(c.measureText(text).width) + 12;
      x = Math.max(width / 2 + 3, Math.min(W - width / 2 - 3, x));
      c.fillStyle = ink.bg;
      c.fillRect(x - width / 2, y - 11, width, 16);
      c.fillStyle = color;
      c.textAlign = 'center';
      c.fillText(text, x, y + 1);
      c.textAlign = 'left';
    };
    c.fillStyle = ink.bg;
    c.fillRect(0, 0, W, H);
    c.save();
    c.beginPath();
    c.rect(0, top, W, fieldH);
    c.clip();
    const bg = this.background;
    if (bg?.complete && bg.naturalWidth) {
      const offset = reduced ? 0 : (camera * 0.26) % 70;
      const plates = this.levelPlates(bg, W, fieldH);
      c.drawImage(plates.far, 0, top - offset);
      c.drawImage(plates.wall, 0, top);
    }
    // Depth graduations are attached to the shaft, unlike the slow service level.
    c.font = '10px "Redline Mono", monospace';
    for (let j = 0; j <= room.exit; j += 17) {
      const y = yy(j);
      if (!visible(y)) continue;
      c.fillStyle = 'rgba(242,245,247,.35)';
      c.fillRect(rail - 3, y, j % 34 === 0 ? 8 : 3, 1);
    }
    if (onboarding || steer) {
      c.beginPath();
      for (const [i, p] of this.projected(r, steer).entries()) {
        if (i === 0) c.moveTo(xx(p.x), yy(p.y));
        else c.lineTo(xx(p.x), yy(p.y));
      }
      c.lineWidth = 1.5;
      c.strokeStyle = ink.amber;
      c.setLineDash([2, 4]);
      c.stroke();
      c.setLineDash([]);
    }
    room.platforms.forEach((platform, i) => {
      const x = xx(platform),
        y = yy(34 + i * 34);
      if (room.broken?.includes(i) || !visible(y)) return;
      const w = lane * (r.perks.includes('magnet') ? 0.34 : 0.24);
      const collected = room.collected?.includes(i);
      // Narrow diagonal hangers anchor the casting without implying a landing surface.
      const wall = platform < 50 ? rail - 10 : W - rail + 10;
      const end = x + (wall < x ? -1 : 1) * w * 0.38;
      c.beginPath();
      c.moveTo(wall, y - 27);
      c.lineTo(end, y + 5);
      c.strokeStyle = 'rgba(18,19,26,.92)';
      c.lineWidth = 4;
      c.stroke();
      c.strokeStyle = 'rgba(242,245,247,.28)';
      c.lineWidth = 1;
      c.stroke();
      if (collected) c.globalAlpha = 0.72;
      kit(0, x, y + 4, w, 32);
      c.globalAlpha = 1;
      if (!collected) kit(1, x, y - 11, 28);
      if (room.kind === 'crumble') {
        c.strokeStyle = ink.red;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x - 3, y - 2);
        c.lineTo(x + 2, y + 2);
        c.lineTo(x - 1, y + 7);
        c.stroke();
      }
      if (onboarding && i === 0) {
        c.strokeStyle = ink.amber;
        c.lineWidth = 1;
        c.strokeRect(x - w / 2 - 2, y - 2, w + 4, 11);
      }
    });
    for (const h of room.hazards) if (visible(yy(h))) kit(2, xx(50), yy(h), lane * 0.23, 31);
    if (room.wind) {
      const arrow = room.wind > 0 ? '→' : '←';
      for (let h = 48; h < room.exit; h += 60)
        if (visible(yy(h))) badge(arrow, xx(room.wind > 0 ? 6 : 94), yy(h), ink.amber);
    }
    const bossAlive = room.guardian && room.enemies.some((e) => e.kind === 'guard');
    for (const e of room.enemies) {
      const x = xx(e.x),
        y = yy(e.y),
        boss = !!room.guardian && e.kind === 'guard';
      if (!visible(y)) continue;
      const size = boss ? 74 : 49,
        frame = e.stun > 0 ? 2 : reduced ? 0 : Math.floor(now / 220) % 2;
      cell(
        c,
        boss ? actors.guardians : actors.drones,
        3,
        boss ? b : families.indexOf(e.kind),
        frame,
        x,
        y,
        size,
      );
      if (boss || e.hp > 2) {
        const hp = Math.min(22, Math.ceil(e.hp) * 2);
        c.fillStyle = ink.bg;
        c.fillRect(x - 13, y - size * 0.43, 26, 4);
        c.fillStyle = ink.red;
        c.fillRect(x - 12, y - size * 0.43 + 1, hp, 2);
      }
      if (
        boss &&
        e.cool > 0 &&
        e.cool <= 0.64 &&
        !e.stun &&
        Math.abs(e.y - r.y) < 70 &&
        Math.abs(e.x - r.x) < 18
      )
        badge('⚠ CHARGE', x, y - size * 0.5 - 5, ink.amber);
      else if (boss && b === 5 && room.enemies.some((other) => other.kind === 'wisp'))
        badge('◇ SHIELDED', x, y - size * 0.5 - 5, ink.chalk);
      else if (boss && b === 1) badge('◇ PLATED', x, y - size * 0.5 - 5, ink.chalk);
      if (onboarding) {
        c.strokeStyle = ink.red;
        c.lineWidth = 2;
        for (const d of [-1, 1]) {
          c.beginPath();
          c.moveTo(x + d * 21, y - 8);
          c.lineTo(x + d * 21, y + 9);
          c.lineTo(x + d * 16, y + 9);
          c.stroke();
        }
      }
    }
    const guard = bossAlive ? room.enemies.find((e) => e.kind === 'guard') : undefined;
    if (guard && yy(guard.y) > H - 35) badge('↓ GUARDIAN', xx(guard.x), H - 10, ink.red);
    const exitY = yy(room.exit);
    if (visible(exitY)) {
      c.fillStyle = ink.bg;
      c.fillRect(rail, exitY, lane, 13);
      c.fillStyle = bossAlive ? ink.red : ink.amber;
      for (let x = rail; x < rail + lane - 10; x += 12) c.fillRect(x, exitY, 8, 2);
      badge(
        bossAlive ? '× CORE LOCK' : '↓ AIRLOCK',
        W / 2,
        exitY + 10,
        bossAlive ? ink.red : ink.chalk,
      );
    }
    const x = xx(visualX),
      y = yy(visualY),
      compression = !reduced && now - this.landed < 90 ? 0.82 : 1;
    const firing = now - this.shot < 70,
      hurt = now - this.hurt < 250;
    if (!reduced)
      for (const f of this.fragments) {
        const age = now - f.born;
        if (age < 0 || age > f.life) continue;
        const travel = age / 1000,
          progress = age / f.life;
        c.globalAlpha = 1 - progress;
        kit(
          f.tile,
          xx(f.x) + f.vx * travel * 9,
          yy(f.y) + f.vy * travel * 9 + 135 * travel * travel + (f.tile === 4 ? 15 : 0),
          f.tile === 4 ? 16 + 18 * progress : 8,
        );
      }
    c.globalAlpha = 1;
    const size = compact ? 53 : 61;
    cell(
      c,
      actors.rigs,
      3,
      suits.indexOf(r.suit),
      hurt ? 2 : firing ? 1 : 0,
      x,
      y - size * 0.19,
      size,
      size * compression,
    );
    if (firing && !reduced) kit(3, x + size * 0.22, y + size * 0.34, 18, 30);
    for (const hit of this.contacts)
      if (now - hit.born < 35) {
        cell(
          c,
          hit.boss ? actors.guardians : actors.drones,
          3,
          hit.boss ? b : hit.family,
          2,
          xx(hit.x),
          yy(hit.y),
          hit.boss ? 74 : 49,
        );
      }
    if (this.tag.born + 570 > now)
      badge(this.tag.text, x, Math.max(top + 17, y - 30), hurt ? ink.red : ink.amber);
    c.restore();
    // Move a single receipt to the instrument after the rule has banked it.
    if (!reduced && this.banked && now - this.landed >= 0 && now - this.landed < 300) {
      const t = (now - this.landed) / 300;
      const destX = compact ? W - 32 : 26,
        destY = compact ? 18 : H - 25;
      kit(1, x + (destX - x) * t, y + (destY - y) * t, 22 * (1 - 0.5 * t));
    }
  }
}
