import type { GameState } from './game';

/** The complete, deliberately small material palette for the Corebound cavern. */
export const PALETTE = {
  BG: '#1a1118',
  SURFACE: '#2b1d28',
  INK_PRIMARY: '#fff1e8',
  ACCENT: '#29adff',
  ALERT: '#ff6b2b',
} as const;

export type CavernOptions = {
  time: number;
  reducedMotion: boolean;
  onboarding: boolean;
  target?: { x: number; y: number };
  pressed: boolean;
  power: number;
  angle: number;
};

const W = 420;
const H = 700;
const cradle = { x: 210, y: 648 };
const rim = '#493344';
const shadow = 'rgba(0, 0, 0, 0.5)';
type Debris = { x: number; y: number; dx: number; dy: number; born: number; color: string };
type RenderMemory = {
  alive: Map<string, { x: number; y: number; core?: boolean }>;
  debris: Debris[];
};
const renderMemory = new WeakMap<GameState, RenderMemory>();

const alpha = (hex: string, amount: number) => {
  const value = Math.round(Math.max(0, Math.min(1, amount)) * 255)
    .toString(16)
    .padStart(2, '0');
  return hex + value;
};

const line = (x: CanvasRenderingContext2D, points: Array<{ x: number; y: number }>) => {
  x.beginPath();
  x.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) x.lineTo(point.x, point.y);
};

const rock = (x: CanvasRenderingContext2D, side: 'left' | 'right', y: number, span: number) => {
  const inward = side === 'left' ? 1 : -1;
  const edge = side === 'left' ? 0 : W;
  const a = edge + inward * span;
  x.fillStyle = PALETTE.SURFACE;
  x.beginPath();
  x.moveTo(edge, y - 46);
  x.lineTo(a, y - 24);
  x.lineTo(edge + inward * (span - 18), y + 12);
  x.lineTo(a, y + 48);
  x.lineTo(edge, y + 66);
  x.closePath();
  x.fill();
  x.strokeStyle = rim;
  x.lineWidth = 2;
  x.stroke();
  x.fillStyle = alpha(PALETTE.INK_PRIMARY, 0.07);
  x.beginPath();
  x.moveTo(edge + inward * 7, y - 37);
  x.lineTo(a - inward * 13, y - 18);
  x.lineTo(edge + inward * (span - 23), y + 7);
  x.lineTo(edge + inward * 8, y + 18);
  x.closePath();
  x.fill();
};

function raySegment(
  from: { x: number; y: number },
  velocity: { x: number; y: number },
  game: GameState,
) {
  let best = { t: 1000, kind: 'none' as 'wall' | 'block' | 'none', normal: { x: 0, y: 0 } };
  const wall = (t: number, normal: { x: number; y: number }) => {
    if (t > 0 && t < best.t) best = { t, kind: 'wall', normal };
  };
  if (velocity.x < 0) wall((12 - from.x) / velocity.x, { x: 1, y: 0 });
  if (velocity.x > 0) wall((408 - from.x) / velocity.x, { x: -1, y: 0 });
  if (velocity.y < 0) wall((12 - from.y) / velocity.y, { x: 0, y: 1 });
  for (const block of game.blocks.filter((b) => b.alive)) {
    const minX = block.x - 22,
      maxX = block.x + 22,
      minY = block.y - 22,
      maxY = block.y + 22;
    const tx1 = (minX - from.x) / velocity.x,
      tx2 = (maxX - from.x) / velocity.x;
    const ty1 = (minY - from.y) / velocity.y,
      ty2 = (maxY - from.y) / velocity.y;
    const enter = Math.max(Math.min(tx1, tx2), Math.min(ty1, ty2));
    const exit = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2));
    if (enter > 0.01 && enter < exit && enter < best.t) {
      const nx = Math.min(tx1, tx2) > Math.min(ty1, ty2) ? (velocity.x > 0 ? -1 : 1) : 0;
      const ny = nx ? 0 : velocity.y > 0 ? -1 : 1;
      best = { t: enter, kind: 'block', normal: { x: nx, y: ny } };
    }
  }
  return best;
}

function trajectory(
  game: GameState,
  angle: number,
  onboarding: boolean,
  focus?: { x: number; y: number },
) {
  const towardFocus =
    focus && Math.hypot(focus.x - cradle.x, focus.y - cradle.y) > 1
      ? { x: focus.x - cradle.x, y: focus.y - cradle.y }
      : undefined;
  const focusLength = towardFocus ? Math.hypot(towardFocus.x, towardFocus.y) : 1;
  let direction =
    onboarding && towardFocus
      ? { x: towardFocus.x / focusLength, y: towardFocus.y / focusLength }
      : { x: Math.cos(angle), y: Math.sin(angle) };
  let origin = { ...cradle };
  const points = [origin];
  let impact: { x: number; y: number } | undefined;
  for (let i = 0; i < 3; i++) {
    const hit = raySegment(origin, direction, game);
    const point = { x: origin.x + direction.x * hit.t, y: origin.y + direction.y * hit.t };
    points.push(point);
    if (hit.kind === 'block') {
      impact = point;
      break;
    }
    if (hit.kind !== 'wall') break;
    direction = {
      x: direction.x - 2 * (direction.x * hit.normal.x + direction.y * hit.normal.y) * hit.normal.x,
      y: direction.y - 2 * (direction.x * hit.normal.x + direction.y * hit.normal.y) * hit.normal.y,
    };
    origin = { x: point.x + direction.x * 2, y: point.y + direction.y * 2 };
  }
  return { points, impact };
}

function blockMaterial(x: CanvasRenderingContext2D, game: GameState, pressedId?: string) {
  for (const block of game.blocks.filter((b) => b.alive)) {
    const left = block.x - 18,
      top = block.y - 18;
    x.save();
    if (block.id === pressedId) {
      x.translate(block.x, block.y);
      x.scale(1.06, 1.06);
      x.translate(-block.x, -block.y);
    }
    x.shadowColor = shadow;
    x.shadowBlur = 4;
    x.shadowOffsetY = 3;
    x.fillStyle = block.core ? PALETTE.ALERT : PALETTE.SURFACE;
    x.beginPath();
    x.roundRect(left, top, 36, 36, 8);
    x.fill();
    x.restore();
    x.strokeStyle = rim;
    x.lineWidth = 2;
    x.beginPath();
    x.roundRect(left, top, 36, 36, 8);
    x.stroke();
    x.save();
    x.translate(block.x, block.y);
    if (block.core) {
      x.fillStyle = PALETTE.BG;
      x.beginPath();
      x.arc(0, 0, 10, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = PALETTE.INK_PRIMARY;
      x.lineWidth = 1.5;
      x.beginPath();
      x.arc(0, 0, 13, 0, Math.PI * 2);
      x.stroke();
      x.fillStyle = PALETTE.INK_PRIMARY;
      x.font = '700 11px ui-monospace, monospace';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(String(Math.max(1, Math.ceil(block.hp))), 0, 1);
      for (let i = 0; i < 6; i++) {
        x.fillStyle = PALETTE.INK_PRIMARY;
        x.fillRect(Math.cos(i) * 14 - 1, Math.sin(i) * 14 - 1, 2, 2);
      }
    } else if (block.kind === 'armor' || block.kind === 'anchor') {
      x.strokeStyle = PALETTE.INK_PRIMARY;
      x.lineWidth = 2;
      x.strokeRect(-10, -10, 20, 20);
      x.beginPath();
      x.moveTo(-14, 0);
      x.lineTo(14, 0);
      x.moveTo(0, -14);
      x.lineTo(0, 14);
      x.stroke();
    } else if (block.kind === 'glass' || block.kind === 'splitter') {
      x.strokeStyle = PALETTE.ACCENT;
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(-13, 11);
      x.lineTo(-3, -12);
      x.lineTo(8, 2);
      x.lineTo(14, -12);
      x.stroke();
    } else if (block.kind === 'volatile') {
      x.fillStyle = PALETTE.ALERT;
      x.beginPath();
      x.moveTo(0, -13);
      x.lineTo(10, 0);
      x.lineTo(0, 13);
      x.lineTo(-10, 0);
      x.closePath();
      x.fill();
    } else if (block.kind === 'gravity') {
      x.strokeStyle = PALETTE.ACCENT;
      x.lineWidth = 2;
      x.beginPath();
      x.arc(0, 0, 11, 0, Math.PI * 2);
      x.stroke();
      x.fillStyle = PALETTE.ACCENT;
      x.fillRect(-2, -2, 4, 4);
    } else {
      x.fillStyle = PALETTE.INK_PRIMARY;
      x.font = '700 12px ui-monospace, monospace';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(String(Math.max(1, Math.ceil(block.hp))), 0, 1);
    }
    x.restore();
  }
}

function ghostHand(x: CanvasRenderingContext2D, time: number, reduced: boolean) {
  const glide = reduced ? 0.5 : (Math.sin(time / 560) + 1) / 2;
  const px = cradle.x - 15 - glide * 46;
  const py = cradle.y - 2 - glide * 98;
  x.save();
  x.globalAlpha = 0.75;
  x.fillStyle = PALETTE.INK_PRIMARY;
  x.beginPath();
  x.roundRect(px - 8, py - 5, 17, 19, 7);
  x.fill();
  x.lineWidth = 3;
  x.lineCap = 'round';
  x.strokeStyle = PALETTE.INK_PRIMARY;
  // Palm, thumb, and the one extended index finger read as a touch gesture at phone scale.
  line(x, [
    { x: px - 4, y: py - 3 },
    { x: px - 11, y: py - 13 },
    { x: px - 8, y: py - 16 },
  ]);
  x.stroke();
  line(x, [
    { x: px + 2, y: py - 3 },
    { x: px + 2, y: py - 21 },
  ]);
  x.stroke();
  x.strokeStyle = alpha(PALETTE.ACCENT, 0.8);
  x.lineWidth = 2;
  x.beginPath();
  x.arc(px + 2, py - 23, 7, 0, Math.PI * 2);
  x.stroke();
  x.restore();
}

function updateDebris(game: GameState, time: number) {
  const memory: RenderMemory = renderMemory.get(game) ?? { alive: new Map(), debris: [] };
  const now = new Map(
    game.blocks
      .filter((block) => block.alive)
      .map((block) => [block.id, { x: block.x, y: block.y, core: block.core }]),
  );
  for (const [id, block] of memory.alive)
    if (!now.has(id)) {
      for (let i = 0; i < 7; i++) {
        const phase = (i / 7) * Math.PI * 2 + block.x * 0.01;
        memory.debris.push({
          x: block.x,
          y: block.y,
          dx: Math.cos(phase) * (14 + i * 2),
          dy: Math.sin(phase) * (10 + i),
          born: time,
          color: block.core ? PALETTE.ALERT : i % 2 ? PALETTE.SURFACE : PALETTE.INK_PRIMARY,
        });
      }
    }
  memory.alive = now;
  memory.debris = memory.debris.filter((piece) => time - piece.born < 520);
  renderMemory.set(game, memory);
  return memory.debris;
}

function drawDebris(x: CanvasRenderingContext2D, debris: Debris[], time: number, reduced: boolean) {
  for (const piece of debris) {
    const progress = Math.max(0, Math.min(1, (time - piece.born) / 520));
    x.fillStyle = alpha(piece.color, 1 - progress);
    x.fillRect(
      piece.x + piece.dx * progress,
      piece.y + piece.dy * progress + (reduced ? 0 : 14 * progress * progress),
      3,
      3,
    );
  }
}

/** Original SVG scene for the title screen; it contains no typography. */
export function titleArt() {
  return `<svg viewBox="0 0 420 260" role="img" aria-label="A cyan drill cuts through an obsidian planet toward a molten core" xmlns="http://www.w3.org/2000/svg"><rect width="420" height="260" rx="8" fill="${PALETTE.BG}"/><path d="M0 40 80 0 110 54 54 109 0 91ZM420 27 346 0 322 63 382 121 420 98ZM0 217l66-36 46 38-50 41H0Zm420 8-62-44-50 42 48 37h64Z" fill="${PALETTE.SURFACE}" stroke="${rim}" stroke-width="2"/><circle cx="210" cy="130" r="94" fill="${PALETTE.SURFACE}" stroke="${rim}" stroke-width="6"/><path d="M136 86 183 51l33 48 51-11-7 59-42 27-52-19-40-31Z" fill="${PALETTE.BG}"/><circle cx="211" cy="132" r="34" fill="${PALETTE.ALERT}"/><circle cx="211" cy="132" r="18" fill="${PALETTE.BG}" stroke="${PALETTE.INK_PRIMARY}" stroke-width="3"/><path d="M62 187 177 143" stroke="${PALETTE.ACCENT}" stroke-width="8" stroke-linecap="round"/><path d="m53 178 36-8-23 29Z" fill="${PALETTE.INK_PRIMARY}" stroke="${rim}" stroke-width="3"/><path d="m134 159 63-23" stroke="${PALETTE.ACCENT}" stroke-width="3" stroke-dasharray="7 7"/><path d="M275 64 315 104 290 125 252 87Z" fill="${PALETTE.INK_PRIMARY}" stroke="${rim}" stroke-width="3"/><path d="m258 92 37 7-23 25Z" fill="${PALETTE.ACCENT}"/><circle cx="322" cy="113" r="6" fill="${PALETTE.ACCENT}"/><circle cx="108" cy="113" r="4" fill="${PALETTE.INK_PRIMARY}"/></svg>`;
}

export function drawCavern(x: CanvasRenderingContext2D, game: GameState, options: CavernOptions) {
  const t = options.reducedMotion ? 0 : options.time;
  x.clearRect(0, 0, W, H);
  x.fillStyle = PALETTE.BG;
  x.fillRect(0, 0, W, H);
  const glow = x.createRadialGradient(210, 440, 8, 210, 440, 290);
  glow.addColorStop(0, alpha(PALETTE.ALERT, 0.12));
  glow.addColorStop(1, alpha(PALETTE.BG, 0));
  x.fillStyle = glow;
  x.fillRect(0, 0, W, H);
  // Faint strata make the central void read as a carved shaft, without competing with targets.
  x.strokeStyle = alpha(PALETTE.SURFACE, 0.58);
  x.lineWidth = 1;
  for (let y = 95; y < 625; y += 58) {
    x.beginPath();
    x.moveTo(68, y + ((y / 58) % 2) * 7);
    x.bezierCurveTo(146, y - 14, 266, y + 18, 352, y - 4);
    x.stroke();
    x.strokeStyle = alpha(PALETTE.INK_PRIMARY, 0.045);
    x.beginPath();
    x.moveTo(98, y + 9);
    x.bezierCurveTo(188, y - 3, 248, y + 26, 324, y + 6);
    x.stroke();
    x.strokeStyle = alpha(PALETTE.SURFACE, 0.58);
  }
  for (let y = 42; y < 690; y += 76) {
    rock(x, 'left', y, 46 + ((y / 19) % 3) * 11);
    rock(x, 'right', y + 23, 46 + ((y / 23) % 3) * 12);
  }
  x.fillStyle = alpha(PALETTE.ALERT, 0.18);
  x.beginPath();
  x.ellipse(210, 688, 145, 42, 0, Math.PI, Math.PI * 2);
  x.fill();
  for (let i = 0; i < 12; i++) {
    const px = 74 + ((i * 71) % 272),
      py = 608 + ((i * 37) % 75);
    x.fillStyle = alpha(PALETTE.ALERT, 0.25 + (i % 3) * 0.1);
    x.fillRect(px, py, 2, 2);
  }
  const desired = options.target
    ? Math.atan2(options.target.y - cradle.y, options.target.x - cradle.x)
    : options.angle;
  const route =
    game.status === 'aim'
      ? trajectory(game, desired, options.onboarding && !options.pressed, options.target)
      : undefined;
  const pressedBlock =
    options.pressed && route?.impact
      ? game.blocks
          .filter((block) => block.alive)
          .sort(
            (a, b) =>
              Math.hypot(a.x - route.impact!.x, a.y - route.impact!.y) -
              Math.hypot(b.x - route.impact!.x, b.y - route.impact!.y),
          )[0]?.id
      : undefined;
  blockMaterial(x, game, pressedBlock);
  if (game.status === 'aim') {
    if (!route) return;
    x.save();
    x.shadowColor = PALETTE.ACCENT;
    x.shadowBlur = 12;
    x.strokeStyle = alpha(PALETTE.ACCENT, options.pressed ? 0.96 : 0.64);
    x.lineWidth = options.pressed ? 3 : 2;
    x.setLineDash(options.pressed ? [] : [5, 7]);
    line(x, route.points);
    x.stroke();
    x.restore();
    if (route.impact) {
      const pulse = options.reducedMotion ? 0.7 : 0.56 + Math.sin(t / 180) * 0.22;
      x.strokeStyle = alpha(PALETTE.ACCENT, pulse);
      x.lineWidth = 2;
      x.beginPath();
      x.arc(route.impact.x, route.impact.y, 20 + pulse * 8, 0, Math.PI * 2);
      x.stroke();
    }
    if (options.onboarding && !options.pressed) ghostHand(x, t, options.reducedMotion);
  }
  for (const ball of game.balls.filter((b) => b.alive)) {
    x.fillStyle = alpha(PALETTE.ACCENT, 0.22);
    x.beginPath();
    x.arc(ball.x - ball.vx * 2.5, ball.y - ball.vy * 2.5, ball.radius * 1.6, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = PALETTE.INK_PRIMARY;
    x.beginPath();
    x.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    x.fill();
  }
  drawDebris(x, updateDebris(game, options.time), options.time, options.reducedMotion);
  const power = Math.max(0, Math.min(1, options.power / 13));
  x.strokeStyle = rim;
  x.lineWidth = 8;
  x.beginPath();
  x.arc(cradle.x, cradle.y, 30, Math.PI * 1.12, Math.PI * 1.88);
  x.stroke();
  x.strokeStyle = PALETTE.ACCENT;
  x.lineWidth = 4;
  x.beginPath();
  x.arc(cradle.x, cradle.y, 30, Math.PI * 1.12, Math.PI * (1.12 + power * 0.76));
  x.stroke();
  x.save();
  x.shadowColor = PALETTE.ACCENT;
  x.shadowBlur = options.pressed ? 16 : 7;
  x.fillStyle = PALETTE.INK_PRIMARY;
  x.beginPath();
  x.arc(cradle.x, cradle.y, options.pressed ? 14 : 12, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = PALETTE.ACCENT;
  x.fillRect(cradle.x - 3, cradle.y - 3, 6, 6);
  x.restore();
}
