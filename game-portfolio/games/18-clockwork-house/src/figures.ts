import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import {
  exitUnlocked,
  gateOpen,
  visibleThreatTiles,
  type State,
} from './rules';

export const position = (n: number, height = 0.09) =>
  new Vector3(
    (n % 7) - 3,
    Math.floor(n / 63) * 1.62 + height,
    Math.floor((n % 63) / 7) - 4,
  );
const actors = ['courier', 'patrol', 'sentry', 'listener', 'lantern', 'hunter'];
const props = ['crate', 'gate', 'key', 'memory', 'lever', 'door', 'door-open'];
const bearing = (facing: number) => [4, 2, 0, 6][facing];
type Piece = {
  name: string;
  at: Vector3;
  angle: number;
  size: number;
  pose: number;
};
type Move = {
  piece: Piece;
  from: Vector3;
  to: Vector3;
  yaw: number;
  turn: number;
  delay: number;
  duration: number;
  moving: boolean;
  fade: boolean;
};
const limit = (n: number) => Math.min(1, Math.max(0, n));
const picture = (url: string) => {
  const img = new Image();
  img.src = './atelier/' + url;
  return img;
};

/** Registered miniatures use the same GLB sockets, orthographic projection and
 * window light as the cabinet. A change to a keeper never repaints the joinery.
 */
export class Figures {
  readonly surface = document.createElement('canvas');
  private ctx = this.surface.getContext('2d')!;
  private atlas = picture('porcelain.webp');
  private lens = picture('lantern-pool.png');
  private contact = picture('contact.png');
  private last?: State;
  private characters: Piece[] = [];
  private objects: Piece[] = [];
  private motions: Move[] = [];
  private start = 0;
  private lampFrom = 1;
  private hint = -1;
  private preview = -1;
  private crate = -1;
  private danger = false;
  private forecast: number[] = [];
  private sight: number[] = [];
  private dirty = true;
  get animating() {
    return this.motions.length > 0;
  }
  constructor(canvas: HTMLCanvasElement) {
    this.surface.className = 'figurines';
    this.surface.setAttribute('aria-hidden', 'true');
    canvas.after(this.surface);
    for (const img of [this.atlas, this.lens, this.contact])
      img.onload = () => {
        this.dirty = true;
      };
  }
  async ready() {
    await Promise.all(
      [this.atlas, this.lens, this.contact].map((img) => img.decode()),
    );
  }
  resize(width: number, height: number) {
    this.surface.width = width;
    this.surface.height = height;
    this.dirty = true;
  }
  setHint(tile: number) {
    if (this.hint !== tile) {
      this.hint = tile;
      this.dirty = true;
    }
  }
  setPreview(
    tile: number,
    danger: boolean,
    crate: number,
    forecast: Iterable<number>,
  ) {
    if (this.preview === tile && tile < 0) return;
    this.preview = tile;
    this.danger = danger;
    this.crate = crate;
    this.forecast = [...forecast];
    this.dirty = true;
  }
  update(s: State, reduced: boolean) {
    if (s === this.last) return;
    const entering = s.room.id !== this.last?.room.id;
    const previous = this.last;
    this.last = s;
    const rewind = !entering && !!previous && s.turn < previous.turn;
    this.start = performance.now();
    this.lampFrom = Number(entering || reduced ? s.lamp : previous?.lamp);
    this.sight = [...visibleThreatTiles(s)];
    this.objects = [];
    const prop = (name: string, cell: number, size = 1, angle = 0) => {
      if (cell >= 0)
        this.objects.push({ name, at: position(cell), angle, size, pose: 0 });
    };
    prop(exitUnlocked(s) ? 'door-open' : 'door', s.room.exit);
    prop('crate', s.crate);
    if (!gateOpen(s)) prop('gate', s.room.gate);
    if (!s.key) prop('key', s.room.key, 1.2);
    if (!s.relic) prop('memory', s.room.relic, 1.15);
    prop('lever', s.room.lever, 1, s.lever ? 4 : 0);
    if (entering) this.characters = [];
    this.motions = [];
    const diff = !entering && previous ? s.at - previous.at : 0;
    const yaw =
      diff === 1
        ? 2
        : diff === -1
          ? 6
          : diff === -7
            ? 4
            : diff === 7
              ? 0
              : (this.characters[0]?.angle ?? 0);
    const people = [
      { name: 'courier', cell: s.at, angle: yaw },
      ...s.guards.map((g, i) => ({
        name: s.room.guards[i].kind,
        cell: g.at,
        angle: bearing(g.facing),
      })),
    ];
    for (const [i, { name, cell, angle }] of people.entries()) {
      const to = position(cell);
      const old = this.characters[i];
      if (!old) {
        this.characters.push({
          name,
          at: to,
          angle,
          size: i ? 1.06 : 1.18,
          pose: 0,
        });
        continue;
      }
      const delta = ((angle - old.angle + 12) % 8) - 4;
      this.motions.push({
        piece: old,
        from: old.at.clone(),
        to,
        yaw: old.angle,
        turn: delta,
        delay: reduced || rewind || !i ? 0 : 160 + (i - 1) * 35,
        duration: reduced ? 95 : rewind ? 180 : i ? 110 : 160,
        moving: Vector3.DistanceSquared(old.at, to) > 0.001,
        fade: reduced,
      });
    }
    this.dirty = true;
  }
  draw(project: (p: Vector3) => Vector3, px: number) {
    const s = this.last;
    if (!s || (!this.dirty && !this.motions.length)) return;
    this.dirty = false;
    const ctx = this.ctx,
      age = performance.now() - this.start;
    ctx.clearRect(0, 0, this.surface.width, this.surface.height);
    let alpha = 1;
    this.motions = this.motions.filter((m) => {
      const t = limit((age - m.delay) / m.duration),
        smooth = t * t * (3 - 2 * t);
      if (m.fade) {
        m.piece.at.copyFrom(m.to);
        m.piece.angle = m.yaw + m.turn;
        alpha = 0.76 + 0.24 * t;
      } else {
        Vector3.LerpToRef(m.from, m.to, smooth, m.piece.at);
        if (m.moving) m.piece.at.y += 0.083 * Math.sin(t * Math.PI);
        m.piece.angle = m.yaw + m.turn * smooth;
        m.piece.pose = m.moving && t > 0.16 && t < 0.84 ? 1 : 0;
      }
      return t < 1;
    });
    const polygon = (points: Vector3[]) => {
      ctx.beginPath();
      points.forEach((v, i) => {
        const p = project(v);
        if (i) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
      });
      ctx.closePath();
    };
    const mark = (
      tile: number,
      kind: 'sight' | 'forecast' | 'hint' | 'safe' | 'danger' | 'crate',
    ) => {
      const at = position(tile, 0.12),
        r = 0.41;
      ctx.save();
      const p = (x: number, z: number) => new Vector3(at.x + x, at.y, at.z + z);
      polygon([p(-r, -r), p(r, -r), p(r, r), p(-r, r)]);
      ctx.strokeStyle =
        kind === 'danger'
          ? '#ff8b76'
          : kind === 'sight'
            ? '#f68f76'
            : kind === 'forecast'
              ? '#ffc49a'
              : '#ffe6b4';
      ctx.lineWidth = Math.max(1.3, px * 0.045);
      if (kind === 'forecast') ctx.setLineDash([px * 0.1, px * 0.06]);
      ctx.stroke();
      if (kind === 'sight' || kind === 'danger') {
        ctx.clip();
        ctx.fillStyle = '#be473f66';
        ctx.fill();
        for (let i = -3; i < 5; i++) {
          const a = project(p(-0.6 + i * 0.23, -0.55)),
            b = project(p(0.15 + i * 0.23, 0.55));
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      } else if (kind !== 'forecast') {
        polygon([p(0, -0.13), p(0.13, 0), p(0, 0.13), p(-0.13, 0)]);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fill();
      }
      ctx.restore();
    };
    this.sight.forEach((tile) => mark(tile, 'sight'));
    this.forecast.forEach((tile) => mark(tile, 'forecast'));
    if (this.hint >= 0) mark(this.hint, 'hint');
    if (this.preview >= 0) mark(this.preview, this.danger ? 'danger' : 'safe');
    if (this.crate >= 0) mark(this.crate, 'crate');
    for (const piece of this.characters) {
      const p = project(piece.at);
      if (this.contact.complete && this.contact.naturalWidth)
        ctx.drawImage(
          this.contact,
          p.x - px * 0.55,
          p.y - px * 0.26,
          px * 1.1,
          px * 0.52,
        );
    }
    const courier = this.characters[0];
    if (!courier) return;
    const foot = project(courier.at);
    ctx.globalAlpha =
      this.lampFrom + (Number(s.lamp) - this.lampFrom) * limit(age / 120);
    if (this.lens.complete && this.lens.naturalWidth)
      ctx.drawImage(
        this.lens,
        foot.x - px * 0.68,
        foot.y - px * 0.33,
        px * 1.36,
        px * 0.68,
      );
    ctx.globalAlpha = alpha;
    if (this.atlas.complete && this.atlas.naturalWidth) {
      for (const piece of [...this.objects, ...this.characters].sort(
        (a, b) =>
          a.at.z +
          a.at.x * 0.31 +
          a.at.y * 0.89 -
          b.at.z -
          b.at.x * 0.31 -
          b.at.y * 0.89,
      )) {
        const actor = actors.indexOf(piece.name);
        let pose = piece.pose;
        if (actor >= 0 && s.status === 'lost') pose = actor === 0 ? 3 : 2;
        else if (
          actor > 0 &&
          s.guards[this.characters.indexOf(piece) - 1]?.alert
        )
          pose = 2;
        const row =
          actor < 0
            ? actors.length * 4 + props.indexOf(piece.name)
            : actor * 4 + pose;
        const p = project(piece.at),
          scale = (px / 77) * piece.size;
        const col = ((Math.round(piece.angle) % 8) + 8) % 8;
        ctx.drawImage(
          this.atlas,
          col * 128,
          row * 128,
          128,
          128,
          p.x - 64 * scale,
          p.y - 94 * scale,
          128 * scale,
          128 * scale,
        );
      }
    }
    ctx.globalAlpha = 1;
  }
}
