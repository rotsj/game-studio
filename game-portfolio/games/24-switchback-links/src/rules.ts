export type Terrain = 'fairway' | 'sand' | 'water' | 'ice' | 'bank' | 'wind';
export type Technique = 'draw' | 'punch' | 'skip' | 'brake' | 'bank' | 'windcut';
export const TECHNIQUES: Technique[] = ['draw', 'punch', 'skip', 'brake', 'bank', 'windcut'];
export type Zone = { kind: Terrain; x: number; y: number; w: number; h: number };
export type Gate = { x: number; y: number; axis: 'x' | 'y'; span: number; speed: number };
export type Hole = {
  id: number;
  terrain: Terrain;
  tee: number;
  cup: number;
  par: number;
  wind: number;
  gate: number;
  teeY: number;
  cupY: number;
  zones: Zone[];
  gates: Gate[];
  alt: { x: number; y: number };
};
const families: Terrain[] = ['fairway', 'sand', 'water', 'ice', 'bank', 'wind'],
  z = (kind: Terrain, x: number, y: number, w: number, h: number): Zone => ({ kind, x, y, w, h });
export const HOLES: Hole[] = Array.from({ length: 48 }, (_, id) => {
  const terrain = families[Math.floor(id / 8)],
    n = id % 8,
    tee = 52 + (n % 3) * 42,
    cup = 258 - (n % 4) * 30,
    base = [z('fairway', 18, 24, 284, 382)];
  let zones = base,
    gates: Gate[] = [];
  if (terrain === 'sand')
    zones = [...base, z('sand', 38 + (n % 2) * 64, 188, 100, 66), z('sand', 178, 105, 72, 48)];
  if (terrain === 'water')
    zones = [...base, z('water', 20, 205, 88 + (n % 3) * 18, 64), z('water', 208, 122, 94, 38)];
  if (terrain === 'ice') zones = [...base, z('ice', 28, 145, 264, 94)];
  if (terrain === 'bank') {
    zones = [...base, z('bank', 18, 86, 24, 252), z('bank', 278, 54, 24, 212)];
    gates = [{ x: 160, y: 170 + n * 8, axis: 'x', span: 88, speed: 0.7 }];
  }
  if (terrain === 'wind') {
    zones = [...base, z('wind', 24, 72, 270, 232)];
    gates = [{ x: 92 + n * 17, y: 145, axis: 'y', span: 104, speed: 0.65 }];
  }
  return {
    id,
    terrain,
    tee,
    cup,
    par: 2 + (id % 3),
    wind: ((id % 7) - 3) * 0.035,
    gate: 110 + ((id * 29) % 130),
    teeY: 374,
    cupY: 70,
    zones,
    gates,
    alt: { x: 268 - (n % 3) * 42, y: 365 },
  };
});
export type Ball = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  strokes: number;
  wet: boolean;
  holed: boolean;
  skips: number;
  waterPass: boolean;
  last: string;
  resting: boolean;
};
export const TECH_COST: Record<Technique, number> = {
  draw: 0,
  punch: 0,
  bank: 0,
  skip: 18,
  brake: 26,
  windcut: 34,
};
export function medal(h: Hole, s: number) {
  return s <= h.par ? 'gold' : s === h.par + 1 ? 'silver' : 'bronze';
}
export function shot(
  h: Hole,
  angle: number,
  power: number,
  tech: Technique,
  from?: Ball,
  alt = false,
): Ball {
  const p = Math.max(0.08, Math.min(1, power)),
    speed =
      (4 + 23 * p) *
      (tech === 'punch' ? 0.78 : tech === 'brake' ? 0.76 : tech === 'skip' ? 1.08 : 1);
  return {
    x: from?.x ?? (alt ? h.alt.x : h.tee),
    y: from?.y ?? (alt ? h.alt.y : h.teeY),
    vx: Math.sin(angle) * speed,
    vy: -Math.cos(angle) * speed,
    strokes: (from?.strokes ?? 0) + 1,
    wet: false,
    holed: false,
    skips: tech === 'skip' ? 1 : 0,
    waterPass: false,
    last: tech,
    resting: false,
  };
}
const inside = (b: Ball, q: Zone) =>
  b.x >= q.x && b.x <= q.x + q.w && b.y >= q.y && b.y <= q.y + q.h;
export const terrainAt = (b: { x: number; y: number }, h: Hole) =>
  (h.zones ?? [z(h.terrain, 0, 0, 320, 430)]).filter((q) => inside(b as Ball, q)).at(-1)?.kind ??
  'fairway';
export const maxStrokes = (h: Hole) => h.par + 4;
export const distanceToCup = (b: { x: number; y: number }, h: Hole) =>
  Math.round(Math.hypot(b.x - h.cup, b.y - h.cupY));
export function scoreLabel(strokes: number, par: number) {
  const diff = strokes - par;
  if (strokes === 1) return 'HOLE IN ONE';
  if (diff <= -2) return 'EAGLE';
  if (diff === -1) return 'BIRDIE';
  if (diff === 0) return 'PAR';
  if (diff === 1) return 'BOGEY';
  return `+${diff}`;
}
export function previewPath(
  h: Hole,
  angle: number,
  power: number,
  tech: Technique,
  from?: Ball,
  alt = false,
  startTime = 0,
  maxSteps = 28,
) {
  const b = shot(h, angle, power, tech, from, alt);
  const points: { x: number; y: number }[] = [{ x: b.x, y: b.y }];
  for (let i = 0; i < maxSteps && !b.wet && !b.holed && !b.resting; i++) {
    tick(b, h, tech, startTime + i / 60);
    if (i % 2 === 1 || b.wet || b.holed || b.resting) points.push({ x: b.x, y: b.y });
  }
  return { points, end: b };
}
export function gatePos(g: Gate, t: number) {
  return g.axis === 'x'
    ? { x: g.x + Math.sin(t * g.speed) * g.span, y: g.y }
    : { x: g.x, y: g.y + Math.sin(t * g.speed) * g.span };
}
export function tick(b: Ball, h: Hole, tech: Technique, time = 0) {
  if (b.wet || b.holed || b.resting) return;
  const before = terrainAt(b, h),
    moving = Math.hypot(b.vx, b.vy) > 1;
  if (before === 'wind' && moving) {
    b.vx += tech === 'windcut' ? h.wind * 0.18 : h.wind;
  }
  if (tech === 'draw' && moving) b.vx += 0.013;
  if (tech === 'windcut' && moving) b.vx -= h.wind * 0.12;
  b.x += b.vx;
  b.y += b.vy;
  const after = terrainAt(b, h);
  let drag = after === 'ice' ? 0.989 : after === 'sand' ? 0.89 : after === 'wind' ? 0.952 : 0.958;
  if (tech === 'punch') drag *= 0.9;
  if (tech === 'brake') drag *= 0.76;
  b.vx *= drag;
  b.vy *= drag;
  if (after === 'bank' && (b.x < 43 || b.x > 277)) {
    b.vx *= tech === 'bank' ? -0.93 : -0.66;
    b.x = Math.max(43, Math.min(277, b.x));
    b.last = 'bank';
  }
  for (const g of h.gates ?? []) {
    const q = gatePos(g, time);
    if (Math.abs(b.x - q.x) < 16 && Math.abs(b.y - q.y) < 9) {
      if (g.axis === 'x') b.vy *= -0.82;
      else b.vx *= -0.82;
      b.last = 'gate';
    }
  }
  const crossing = before !== 'water' && after === 'water',
    hadPass = b.waterPass;
  if (crossing) {
    if (b.skips > 0 && !hadPass) {
      b.skips--;
      b.waterPass = true;
      b.last = 'skip';
    } else b.wet = true;
  }
  if (before === 'water' && after !== 'water') b.waterPass = false;
  if (b.x < 18 || b.x > 302 || b.y < 24 || b.y > 406) b.wet = true;
  if (Math.hypot(b.x - h.cup, b.y - h.cupY) <= 11 && Math.hypot(b.vx, b.vy) <= 2.1) {
    b.holed = true;
    b.vx = b.vy = 0;
    return;
  }
  if (Math.hypot(b.vx, b.vy) < 0.075) {
    b.vx = b.vy = 0;
    b.resting = true;
  }
}
export function simulate(
  h: Hole,
  angle: number,
  power: number,
  tech: Technique,
  from?: Ball,
  alt = false,
  startTime = 0,
) {
  const b = shot(h, angle, power, tech, from, alt);
  for (let i = 0; i < 1200 && !b.wet && !b.holed && !b.resting; i++)
    tick(b, h, tech, startTime + i / 60);
  return b;
}
export type PlanShot = { angle: number; power: number; tech: Technique; frames: number };
export type Plan = { shots: PlanShot[]; won: boolean; strokes: number };
export function legalPlan(
  h: Hole,
  bag: Technique[] = ['draw', 'punch', 'bank'],
  alt = false,
  maxStrokes = 7,
  from?: Ball,
  startFrame = 0,
  input?: (
    angle: number,
    power: number,
    from: Ball | undefined,
  ) => { angle: number; power: number },
): Plan {
  type Node = { b: Ball | undefined; shots: PlanShot[]; time: number };
  let nodes: Node[] = [{ b: from ? { ...from } : undefined, shots: [], time: startFrame }];
  const angles = Array.from({ length: 24 }, (_, i) => -Math.PI + (i * Math.PI * 2) / 24),
    powers = [0.12, 0.18, 0.24, 0.3, 0.38, 0.48, 0.6, 0.74, 0.9];
  for (let depth = 0; depth < maxStrokes; depth++) {
    const next: Node[] = [];
    for (const n of nodes)
      for (const tech of bag)
        for (const angle of angles)
          for (const power of powers) {
            const aim = input?.(angle, power, n.b) ?? { angle, power };
            const b = shot(h, aim.angle, aim.power, tech, n.b, alt);
            let frames = 0;
            for (; frames < 1200 && !b.wet && !b.holed && !b.resting; frames++)
              tick(b, h, tech, (n.time + frames) / 60);
            const shots = [...n.shots, { angle: aim.angle, power: aim.power, tech, frames }];
            if (b.holed) return { shots, won: true, strokes: shots.length };
            if (!b.wet && b.resting) next.push({ b, shots, time: n.time + frames });
          }
    next.sort(
      (a, b) =>
        Math.hypot(a.b!.x - h.cup, a.b!.y - h.cupY) - Math.hypot(b.b!.x - h.cup, b.b!.y - h.cupY),
    );
    nodes = next.slice(0, 120);
  }
  return { shots: [], won: false, strokes: 0 };
}
export function legalShot(h: Hole) {
  const p = legalPlan(h);
  const s = p.shots[0] ?? { angle: 0, power: 0.3, tech: 'draw' as Technique };
  return { ...s, distance: p.won ? 0 : Infinity };
}
