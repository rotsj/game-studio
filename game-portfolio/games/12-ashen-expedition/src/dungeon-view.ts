import { BIOMES, visible, tileAt, type Pos, type Run, type Tile } from './rules';

export const realms = ['Flooded crypt', 'Fungal kiln', 'Ossuary', 'Salt vault', 'Cinder throne'];
export const classes = ['vanguard', 'cinder', 'warden', 'seeker'] as const;
const actors: readonly string[] = [
  ...classes,
  'scuttle',
  'burrow',
  'sporeburst',
  'bulwark',
  'firebolt',
  'pounce',
  'mend',
  'sunder',
  'pilfer',
  'reflect',
  'ray',
  'split',
  'drain',
  'mark',
  'hex',
  'dash',
  'command',
  'flare',
  'revive',
  'harry',
  'boss-root',
  'boss-ash',
  'boss-mirror',
  'boss-flood',
  'boss-summon',
];
const tiles: Tile[] = [
  'floor',
  'wall',
  'stairs',
  'trap',
  'chest',
  'shop',
  'shrine',
  'secret',
  'water',
  'ash',
  'mirror',
  'briar',
  'door',
];
const size = 40;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const same = (a: Pos, b: Pos) => a.x === b.x && a.y === b.y;
type PaintOptions = {
  previous?: Run;
  elapsed: number;
  reduced: boolean;
  contrast: boolean;
  preview?: Pos | null;
  hint?: Pos | null;
};
type Loaded = { name: string; image: HTMLImageElement };
const textures = new Map<string, Loaded>();
let revision = 0;
function texture(key: string, name: string) {
  let slot = textures.get(key);
  if (slot?.name !== name) {
    const image = new Image();
    image.onload = image.onerror = () => {
      revision++;
      window.dispatchEvent(new Event('ashen-art'));
    };
    image.src = './folio/' + name + '.webp';
    slot = { name, image };
    textures.set(key, slot);
  }
  return slot.image.complete && slot.image.naturalWidth ? slot.image : undefined;
}

export function prepareFigures() {
  texture('actors', 'figures');
  texture('fog', 'blind-chart');
  texture('lamp', 'lantern');
}

export function inspectTile(r: Run, at: Pos) {
  if (at.x < 0 || at.x >= r.width || at.y < 0 || at.y >= r.height) return 'Boundary';
  if (!visible(r, at)) return 'Beyond lantern sight';
  const foe = r.enemies.find((e) => same(e, at));
  return foe ? foe.name + ' · ' + foe.hp + ' HP' : same(r.player, at) ? 'Wayfarer' : tileAt(r, at);
}

const intentNames: Record<string, string> = {
  scuttle: 'closing in',
  burrow: 'burrowing',
  sporeburst: 'poison spores',
  bulwark: 'braced',
  firebolt: 'fire bolt',
  pounce: 'pouncing',
  mend: 'mending allies',
  sunder: 'breaking armor',
  pilfer: 'stealing supplies',
  reflect: 'reflecting damage',
  ray: 'lined shot',
  split: 'splitting',
  drain: 'draining light',
  mark: 'marking',
  hex: 'casting hex',
  dash: 'rushing',
  command: 'rallying guards',
  flare: 'blinding flare',
  revive: 'reviving',
  harry: 'ranged harrier',
  guard: 'guarding',
  'boss-root': 'raising thorns',
  'boss-ash': 'stoking ash',
  'boss-mirror': 'mirror barrier',
  'boss-flood': 'rising water',
  'boss-summon': 'summoning guards',
};
export const intentLabel = (intent: string) => intentNames[intent] ?? intent;

let field:
  | { run: Run; contrast: boolean; rev: number; base: HTMLCanvasElement; mask: Path2D }
  | undefined;
// Host snapshots are immutable. Reuse unchanged terrain during combat, rests and status ticks.
// Visibility itself stays in the rules, including class, lantern and talent modifiers.
function sameField(a: Run, b: Run) {
  if (a === b) return true;
  if (
    a.seed !== b.seed ||
    a.floor !== b.floor ||
    a.width !== b.width ||
    a.height !== b.height ||
    a.biome !== b.biome ||
    !same(a.player, b.player) ||
    a.player.light > 12 !== b.player.light > 12 ||
    a.player.light > 0 !== b.player.light > 0 ||
    a.discovered.length !== b.discovered.length
  )
    return false;
  return (
    b.tiles.every(
      (tile, i) =>
        tile === a.tiles[i] &&
        visible(a, { x: i % a.width, y: Math.floor(i / a.width) }) ===
          visible(b, { x: i % b.width, y: Math.floor(i / b.width) }),
    ) && b.discovered.every((id, i) => id === a.discovered[i])
  );
}

function background(r: Run, contrast: boolean) {
  const biome = BIOMES.indexOf(r.biome);
  const atlas = texture('biome', 'stone-' + biome),
    chart = texture('fog', 'blind-chart'),
    light = texture('lamp', 'lantern');
  if (field && field.contrast === contrast && field.rev === revision && sameField(field.run, r)) {
    field.run = r;
    return field;
  }
  const base = field?.base ?? document.createElement('canvas');
  if (base.width !== r.width * 64 || base.height !== r.height * 64) {
    base.width = r.width * 64;
    base.height = r.height * 64;
  }
  const c = base.getContext('2d', { alpha: false })!;
  c.setTransform(64 / size, 0, 0, 64 / size, 0, 0);
  const w = r.width * size,
    h = r.height * size,
    mask = new Path2D();
  c.fillStyle = '#212a28';
  c.fillRect(0, 0, w, h);
  if (chart && !contrast) c.drawImage(chart, 0, 0, w, h);
  const seen = new Set(r.discovered);
  for (let y = 0; y < r.height; y++)
    for (let x = 0; x < r.width; x++) {
      const at = { x, y },
        current = visible(r, at);
      if (!current && !seen.has('map-' + r.floor + '-' + x + '-' + y)) continue;
      const px = x * size,
        py = y * size,
        t = tileAt(r, at),
        col = (x * 31 + y * 13 + r.floor * 7 + r.seed) % 16;
      c.globalAlpha = current ? 1 : contrast ? 0.62 : 0.41;
      if (atlas) c.drawImage(atlas, col * 64, tiles.indexOf(t) * 64, 64, 64, px, py, size, size);
      else {
        c.fillStyle = t === 'wall' ? '#50594d' : '#83816d';
        c.fillRect(px, py, size, size);
      }
      c.globalAlpha = 1;
      if (current) mask.rect(px, py, size, size);
      else if (contrast) {
        c.strokeStyle = '#a1a494';
        c.setLineDash([2, 4]);
        c.strokeRect(px + 1, py + 1, size - 2, size - 2);
        c.setLineDash([]);
      }
    }
  c.save();
  c.clip(mask);
  if (light && !contrast && r.player.light > 0) {
    c.globalCompositeOperation = 'screen';
    const radius = (r.player.light > 12 ? 3.5 : 1.75) * size;
    c.drawImage(
      light,
      (r.player.x + 0.5) * size - radius,
      (r.player.y + 0.5) * size - radius,
      radius * 2,
      radius * 2,
    );
  }
  c.restore();
  field = { run: r, rev: revision, contrast, base, mask };
  return field;
}

function frame(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  id: string,
  pose: number,
  x: number,
  y: number,
) {
  c.fillStyle = 'rgba(15,21,19,.55)';
  c.beginPath();
  c.ellipse(x + 20, y + 34, 14, 4, 0, 0, 2 * Math.PI);
  c.fill();
  if (img)
    c.drawImage(
      img,
      Math.floor(pose) * 64,
      Math.max(0, actors.indexOf(id)) * 64,
      64,
      64,
      x - 1,
      y - 3,
      42,
      42,
    );
  else {
    c.fillStyle = '#efe4c8';
    c.font = 'bold 22px serif';
    c.textAlign = 'center';
    c.fillText(classes.some((role) => role === id) ? '☉' : '!', x + 20, y + 28);
  }
}
function reticle(c: CanvasRenderingContext2D, at: Pos, color: string, cross: boolean) {
  const x = at.x * size + 2,
    y = at.y * size + 2;
  c.save();
  c.translate(x, y);
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    c.moveTo(0, 9);
    c.lineTo(0, 0);
    c.lineTo(9, 0);
    c.translate(36, 0);
    c.rotate(Math.PI / 2);
  }
  if (cross) {
    c.moveTo(13, 13);
    c.lineTo(23, 23);
    c.moveTo(23, 13);
    c.lineTo(13, 23);
  }
  c.strokeStyle = '#282621';
  c.lineWidth = 4;
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = 2;
  c.stroke();
  c.restore();
}
export function paintDungeon(canvas: HTMLCanvasElement, r: Run, opts: PaintOptions) {
  const { base, mask } = background(r, opts.contrast),
    sheet = texture('actors', 'figures');
  const ready = ['actors', 'biome', 'fog'].every((key) => textures.get(key)?.image.complete);
  if (canvas.dataset.ready !== String(ready)) canvas.dataset.ready = String(ready);
  const w = r.width * size,
    h = r.height * size,
    dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round((canvas.clientWidth || w) * dpr),
    height = Math.round((width * h) / w);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const c = canvas.getContext('2d', { alpha: false })!;
  c.setTransform(width / w, 0, 0, height / h, 0, 0);
  c.drawImage(base, 0, 0, w, h);
  c.save();
  c.clip(mask);
  const old = opts.previous?.floor === r.floor ? opts.previous : undefined;
  const t = opts.elapsed,
    phase = opts.reduced ? 1 : clamp(t / 140);
  if (old && t < 180) {
    c.fillStyle = '#202a27';
    c.globalAlpha = (1 - clamp(t / (opts.reduced ? 90 : 180))) * 0.85;
    for (let y = 0; y < r.height; y++)
      for (let x = 0; x < r.width; x++) {
        if (visible(r, { x, y }) && !visible(old, { x, y }))
          c.fillRect(x * size, y * size, size, size);
      }
    c.globalAlpha = 1;
  }
  const foes = r.enemies.filter((e) => visible(r, e));
  const floats: { at: Pos; value: number; delay: number }[] = [];
  for (const [i, e] of foes.entries()) {
    const prior = old?.enemies.find((a) => a.id === e.id);
    const from = prior && old && visible(old, prior) && visible(r, prior) ? prior : e;
    const local = t - 140 - 110 * i,
      progress = opts.reduced ? 1 : clamp(local / 110);
    const damaged = prior && prior.hp > e.hp,
      moved = !same(from, e);
    const pose =
      damaged && t < 150 && !opts.reduced
        ? 24 + Math.min(3, Math.floor(t / 38))
        : moved && progress < 1
          ? Math.floor(progress * 15)
          : 16 + Math.min(3, Math.floor(Math.max(0, t) / 100) % 4);
    const x = lerp(from.x, e.x, progress) * size,
      y = lerp(from.y, e.y, progress) * size;
    if (e.behavior.startsWith('boss-')) {
      c.strokeStyle = '#ebb977';
      c.lineWidth = 2;
      c.strokeRect(x + 2, y + 2, 36, 35);
    }
    frame(c, sheet, e.behavior, pose, x, y);
    if (prior?.aim && !e.aim && !opts.reduced && local < 0 && visible(r, prior.aim))
      reticle(c, prior.aim, '#fff0c1', true);
    c.fillStyle = '#241f19';
    c.fillRect(x + 4, y + 35, 32, 4);
    c.fillStyle = '#de956f';
    c.fillRect(x + 5, y + 36, 30 * clamp(e.hp / e.maxHp), 2);
    if (damaged) floats.push({ at: e, value: prior.hp - e.hp, delay: 0 });
  }
  if (old && !opts.reduced && t < 170) {
    for (const e of old.enemies)
      if (visible(old, e) && visible(r, e) && !r.enemies.some((a) => a.id === e.id)) {
        frame(c, sheet, e.behavior, 28 + Math.min(3, Math.floor(t / 43)), e.x * size, e.y * size);
        floats.push({ at: e, value: e.hp, delay: 0 });
      }
  }
  const start = old?.player ?? r.player,
    moved = !same(start, r.player),
    hit = old && old.player.hp > r.player.hp;
  const attack = old && old.player.strikes !== r.player.strikes;
  const x = lerp(start.x, r.player.x, phase) * size,
    y = lerp(start.y, r.player.y, phase) * size;
  if (opts.hint) reticle(c, opts.hint, '#ebd193', false);
  c.strokeStyle = '#f9d487';
  c.lineWidth = 1.6;
  c.beginPath();
  c.ellipse(x + 20, y + 32, 15, 5, 0, 0, Math.PI * 2);
  c.stroke();
  const pose =
    phase < 1
      ? attack
        ? 20 + Math.floor(phase * 3.99)
        : moved
          ? Math.floor(phase * 15)
          : hit
            ? 24 + Math.floor(phase * 3.99)
            : 16
      : 16 + Math.min(3, Math.floor(Math.max(0, t) / 100) % 4);
  frame(c, sheet, r.player.classId, pose, x, y);
  c.fillStyle = '#ffdd90';
  c.beginPath();
  c.moveTo(x + 15, y + 36);
  c.lineTo(x + 20, y + 39);
  c.lineTo(x + 25, y + 36);
  c.fill();
  for (const e of foes) {
    if (e.aim && visible(r, e.aim))
      reticle(c, e.aim, t < 110 && !opts.reduced ? '#fff0c1' : '#fbab89', true);
  }
  if (opts.preview && visible(r, opts.preview)) reticle(c, opts.preview, '#fff5cf', false);
  if (hit) floats.unshift({ at: r.player, value: old.player.hp - r.player.hp, delay: 100 });
  c.font = 'bold 14px sans-serif';
  c.textAlign = 'center';
  c.lineWidth = 3.5;
  for (const n of floats.slice(0, 5)) {
    const fraction = (t - n.delay) / 420;
    if (fraction < 0 || fraction >= 1) continue;
    const tx = (n.at.x + 0.54) * size,
      ty = (n.at.y + 0.27) * size - (opts.reduced ? 0 : fraction * 8);
    c.strokeStyle = '#251f19';
    c.fillStyle = '#ffe1af';
    c.strokeText('−' + n.value, tx, ty);
    c.fillText('−' + n.value, tx, ty);
  }
  c.restore();
}

// Sample original plate cells for the inspection loupe without synchronizing the main canvas.
export function paintLens(canvas: HTMLCanvasElement, r: Run, at: Pos) {
  const c = canvas.getContext('2d')!;
  c.clearRect(0, 0, 64, 64);
  if (!visible(r, at) || at.x < 0 || at.x >= r.width || at.y < 0 || at.y >= r.height) return;
  const tile = tileAt(r, at),
    stone = texture('biome', 'stone-' + BIOMES.indexOf(r.biome));
  const variant = (at.x * 31 + at.y * 13 + r.floor * 7 + r.seed) % 16;
  if (stone) c.drawImage(stone, variant * 64, tiles.indexOf(tile) * 64, 64, 64, 0, 0, 64, 64);
  const subject = same(r.player, at)
    ? r.player.classId
    : r.enemies.find((e) => same(e, at))?.behavior;
  const sheet = texture('actors', 'figures');
  if (subject && sheet)
    c.drawImage(sheet, 16 * 64, Math.max(0, actors.indexOf(subject)) * 64, 64, 64, 0, 0, 64, 64);
}
