import Matter from 'matter-js';
import { stationFor, type Table } from './rules';
import atlasMap from './hardware.json';

const frames: Record<string, { frame: number[]; pivot: number[] }> = atlasMap;
const ink = '#26352d',
  orange = '#dc541a',
  cream = '#eee9d9';
const plateNames = [
  'CONTACT SEQUENCE',
  'GATE INTERLOCK',
  'STORM FILTER',
  'ECHO DELAY',
  'BAND SELECTOR',
  'DUAL CARRIER',
];
type Ctx = CanvasRenderingContext2D;
function bitmap(name: string) {
  const i = new Image();
  i.src = './cabinet/' + name + '.webp';
  return i;
}
const atlas = bitmap('hardware');
function sprite(c: Ctx, name: string, x: number, y: number, width: number, mirror = false) {
  if (!atlas.complete || !atlas.naturalWidth) return;
  const {
      frame: [sx, sy, sw, sh],
      pivot: [px, py],
    } = frames[name],
    k = width / sw;
  c.save();
  c.translate(x, y);
  if (mirror) c.scale(-1, 1);
  c.drawImage(atlas, sx, sy, sw, sh, -px * k, -py * k, width, sh * k);
  c.restore();
}
function text(
  c: Ctx,
  t: string,
  x: number,
  y: number,
  size: number,
  color = ink,
  align: CanvasTextAlign = 'left',
  mono = false,
) {
  c.fillStyle = color;
  c.font = 'bold ' + size + 'px ' + (mono ? 'monospace' : '"Arial Narrow", Arial, sans-serif');
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(t, x, y);
}
function line(c: Ctx, x: number, y: number, ex: number, ey: number, color: string, w = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(ex, ey);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
function rail(c: Ctx, b: Matter.Body, gate: boolean) {
  const v = b.vertices;
  const p = new Path2D();
  v.forEach(({ x, y }, i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  const g = c.createLinearGradient(b.bounds.min.x, b.bounds.min.y, b.bounds.max.x, b.bounds.max.y);
  g.addColorStop(0, gate ? '#dca95e' : '#586055');
  g.addColorStop(0.45, gate ? '#9c793a' : '#303a32');
  g.addColorStop(1, gate ? '#ba8d46' : '#19251f');
  c.fillStyle = g;
  c.fill(p);
  c.save();
  c.clip(p);
  c.strokeStyle = '#19221a';
  c.lineWidth = 2.3;
  c.stroke(p);
  for (let i = 0; i < 2; i++)
    line(c, v[i].x + 1, v[i].y + 1, v[i + 1].x + 1, v[i + 1].y + 1, '#99a28f', 1.2);
  if (gate) {
    for (let y = b.bounds.min.y + 3; y < b.bounds.max.y; y += 8)
      line(c, b.position.x - 5, y, b.position.x + 5, y + 5, '#473f2d', 2);
  } else {
    const horizontal = b.bounds.max.x - b.bounds.min.x > b.bounds.max.y - b.bounds.min.y;
    const length = horizontal ? b.bounds.max.x - b.bounds.min.x : b.bounds.max.y - b.bounds.min.y;
    c.translate(b.position.x, b.position.y);
    c.rotate(b.angle + (horizontal ? 0 : Math.PI / 2));
    line(c, -length / 2 + 3, -1, length / 2 - 3, -1, '#65705e', 0.6);
    for (const d of [-1, 1]) {
      const x = d * (length / 2 - 6);
      c.fillStyle = '#84907f';
      c.beginPath();
      c.arc(x, 0, 2.1, 0, Math.PI * 2);
      c.fill();
      line(c, x - 1, 1, x + 1, -1, '#374439', 0.9);
    }
  }
  c.restore();
}

type Contact = { x: number; y: number; age: number; label?: string };
export class Cabinet {
  constructor(private repaint: () => void) {
    void atlas
      .decode()
      .then(repaint)
      .catch(() => {});
  }
  private plate?: HTMLImageElement;
  private layout = -1;
  private staticLayer?: HTMLCanvasElement;
  private plateState = '';
  private table?: Table;
  private fx: Contact[] = [];
  private levers = [0, 0];
  private trails: { x: number; y: number }[][] = [];
  private drained = 0;
  private frameInterval = 1000 / 60;
  private economical = false;
  private recoveredMs = 0;

  mount(table: Table, knock: (speed: number, x: number) => void) {
    this.table = table;
    this.staticLayer = undefined;
    this.fx = [];
    this.trails = [];
    this.levers = [0, 0];
    this.drained = 0;
    const layout = stationFor(table.save).layout;
    if (layout !== this.layout) {
      this.layout = layout;
      this.plate = bitmap('bed-' + layout);
      void this.plate
        .decode()
        .then(this.repaint)
        .catch(() => {});
    }
    const last = new Map<number, number>();
    Matter.Events.on(table.engine, 'collisionStart', ({ pairs }) => {
      for (const pair of pairs) {
        const ball = table.balls.includes(pair.bodyA) ? pair.bodyA : pair.bodyB;
        const wall = ball === pair.bodyA ? pair.bodyB : pair.bodyA;
        if (!table.balls.includes(ball) || !wall.isStatic || wall.isSensor || ball.speed < 1.6)
          continue;
        if (table.ticks - (last.get(ball.id) ?? -50) < 4) continue;
        last.set(ball.id, table.ticks);
        const point = pair.collision.supports[0] ?? ball.position;
        knock(ball.speed, point.x);
        this.fx.push({ x: point.x, y: point.y, age: 0 });
      }
    });
  }

  flip(left: boolean) {
    this.levers[left ? 0 : 1] = 1;
  }
  hit(x: number, y: number, label?: string) {
    this.fx.push({ x, y, age: 0, label });
  }
  drain() {
    this.drained = 140;
    this.trails = [];
  }
  advance(elapsed: number) {
    // Drop only moving-layer resolution when frames run long. Keep static
    // lettering at cabinet resolution and require sustained recovery to switch back.
    this.frameInterval += (elapsed - this.frameInterval) * 0.1;
    if (this.frameInterval > 24) this.economical = true;
    this.recoveredMs = this.frameInterval < 18 ? this.recoveredMs + elapsed : 0;
    if (this.recoveredMs > 3000) this.economical = false;
    this.drained = Math.max(0, this.drained - elapsed);
    for (let i = 0; i < 2; i++) this.levers[i] = Math.max(0, this.levers[i] - elapsed / 70);
    for (const f of this.fx) f.age += elapsed;
    this.fx = this.fx.filter((f) => f.age < (f.label ? 400 : 95)).slice(-14);
  }
  private backdrop(table: Table, layer: HTMLCanvasElement) {
    const c = layer.getContext('2d', { alpha: false })!;
    c.setTransform(layer.width / 360, 0, 0, layer.height / 570, 0, 0);
    c.fillStyle = cream;
    c.fillRect(0, 0, 360, 570);
    if (this.plate?.naturalWidth) c.drawImage(this.plate, 0, 0, 360, 570);
    const st = stationFor(table.save),
      family = Math.floor(st.id / 7);
    for (const wall of table.world.bodies)
      if (wall.isStatic && !wall.isSensor && !table.gates.includes(wall)) rail(c, wall, false);
    text(c, st.title.toUpperCase(), 42, 43, 16, '#f1ecd9');
    text(c, plateNames[family], 143, 43, 7.3, '#cfdbc2');
    sprite(c, 'diagram-' + family, 291, 43, 37);
    c.fillStyle = '#f87934';
    c.fillRect(43 + st.id * 6.66, 54, 1.8, 11);
    for (let i = 0; i < 6; i++)
      text(c, String(88 + 4 * i), 44 + 53 * i, 54, 4.7, '#c1cdb3', 'left', true);
    this.drawHardware(c, table);
  }
  draw(canvas: HTMLCanvasElement, aim: boolean, waiting: boolean, quiet: boolean) {
    const table = this.table;
    if (!table) return;
    const plate = canvas.previousElementSibling as HTMLCanvasElement;
    const plateScale = devicePixelRatio > 1 ? 2 : 1;
    const scale = this.economical ? 1 : plateScale;
    if (canvas.width !== 360 * scale) {
      canvas.width = 360 * scale;
      canvas.height = 570 * scale;
    }
    if (plate.width !== 360 * plateScale) {
      plate.width = 360 * plateScale;
      plate.height = 570 * plateScale;
      this.staticLayer = undefined;
    }
    const s = table.save,
      st = stationFor(s);
    const plateState = [
      s.mission,
      s.gateKeys.join(),
      table.gates.map((gate) => gate.collisionFilter.mask).join(),
      !!this.plate?.naturalWidth,
      !!atlas.naturalWidth,
    ].join('/');
    if (this.staticLayer !== plate || this.plateState !== plateState) {
      this.backdrop(table, plate);
      this.staticLayer = plate;
      this.plateState = plateState;
    }
    const x = canvas.getContext('2d')!;
    x.setTransform(scale, 0, 0, scale, 0, 0);
    x.clearRect(0, 0, 360, 570);
    // The status plate sits outside the relay sockets on all four layouts.
    const multiplier = Math.max(1, s.streak);
    x.fillStyle = '#39483c';
    x.fillRect(82, 75, 196, 13);
    text(
      x,
      s.mode === 'daily' ? 'DAILY / STOCK' : s.mode === 'endless' ? 'OPEN CHANNEL' : 'CAMPAIGN',
      89,
      81.5,
      7,
      cream,
    );
    text(x, 'CHAIN ' + s.cleanChain, 179, 81.5, 7, cream, 'center');
    text(x, multiplier + '×', 246, 81.5, 7.5, cream, 'right');
    x.fillStyle = '#6b7567';
    x.fillRect(251, 80, 20, 4);
    x.fillStyle = '#e2b279';
    x.fillRect(251, 80, (20 * s.streakTimer) / 300, 4);
    const band = Math.max(...this.levers);
    if (band > 0) {
      x.fillStyle = 'rgba(200,111,46,' + (0.055 + band * 0.09) + ')';
      x.fillRect(20, 405, 320, 155);
      for (let i = 0; i < 2; i++)
        if (this.levers[i] > 0) {
          const d = i ? 1 : -1;
          for (let n = 0; n < 3; n++) {
            const cx = 180 + d * (42 + n * 15);
            line(x, cx - 3 * d, 427, cx + 3 * d, 419, orange, 2);
            line(x, cx + 3 * d, 419, cx + 4 * d, 425, orange, 1.4);
          }
        }
    }
    if (st.family === 'storm') {
      const lens = table.sensors.find((b) => b.label === 'storm')!.position;
      const overlapsRelay = table.relays.some(
        ({ position }) => Math.hypot(position.x - lens.x, position.y - lens.y) < 36,
      );
      x.globalAlpha = overlapsRelay ? 0.48 : 1;
      sprite(x, 'storm', lens.x, lens.y, 43);
      x.globalAlpha = 1;
      text(x, 'STORM', lens.x, lens.y - 23, 7, ink, 'center', true);
    }
    if (st.family === 'echo' || st.family === 'multiball') {
      x.fillStyle = '#38483d';
      x.fillRect(122, 369, 116, 17);
      if (st.family === 'echo') {
        text(x, 'ECHO', 127, 378, 7.5, cream);
        const max = s.mode !== 'daily' && s.circuits.includes('echo valve') ? 1200 : 900;
        x.fillStyle = '#202e26';
        x.fillRect(155, 375, 76, 5);
        x.fillStyle = '#dbb978';
        x.fillRect(155, 375, (76 * s.echo) / max, 5);
      } else
        for (const i of [0, 1])
          text(
            x,
            (s.carrierHits.includes(i) ? '✓ ' : '○ ') + (i ? 'STRIPE' : 'SLOT'),
            i ? 184 : 127,
            378,
            7.5,
            cream,
          );
    }
    for (let i = 0; i < 2; i++) {
      x.save();
      x.translate(i ? 313 : 47, 493);
      x.rotate((i ? -1 : 1) * (0.49 - 0.9 * this.levers[i]));
      sprite(x, 'paddle-' + i, 0, 0, 112, !!i);
      x.restore();
    }
    for (const [i, b] of table.balls.entries()) {
      const { x: cx, y: cy } = b.position,
        trail = (this.trails[i] ??= []);
      if (!quiet && Math.abs(cy - (trail.at(-1)?.y ?? cy)) < 75) {
        if (!trail.length || trail.at(-1)!.x !== cx || trail.at(-1)!.y !== cy)
          trail.push({ x: cx, y: cy });
        if (trail.length > 5) trail.shift();
        for (let n = 1; n < trail.length; n++)
          line(
            x,
            trail[n - 1].x,
            trail[n - 1].y,
            trail[n].x,
            trail[n].y,
            'rgba(49,71,55,' + n * 0.035 + ')',
            3,
          );
      } else trail.length = 0;
      x.fillStyle = '#717568';
      x.beginPath();
      x.ellipse(cx + 0.8, cy + 2.2, 9.3, 9.5, 0, 0, Math.PI * 2);
      x.fill();
      x.save();
      x.translate(cx, cy);
      x.rotate(b.angle);
      sprite(x, 'carrier-' + i, 0, 0, 20.7);
      x.restore();
      if (waiting && cy > 420) {
        x.beginPath();
        x.strokeStyle = orange;
        x.lineWidth = 1.4;
        x.arc(cx, cy, 14, 0, Math.PI * 2);
        x.stroke();
      }
    }
    if (aim) {
      const v = table.getLaunch();
      for (const b of table.balls.filter((b) => b.position.y > 420)) {
        const cx = b.position.x,
          cy = b.position.y,
          ex = cx + v.x * 5,
          ey = cy + v.y * 5;
        x.setLineDash([4, 3]);
        line(x, cx, cy, ex, ey, orange, 2);
        x.setLineDash([]);
        const ang = Math.atan2(v.y, v.x);
        x.save();
        x.translate(ex, ey);
        x.rotate(ang);
        x.fillStyle = orange;
        x.beginPath();
        x.moveTo(4, 0);
        x.lineTo(-7, -4);
        x.lineTo(-7, 4);
        x.fill();
        x.restore();
      }
    }
    if (!quiet)
      for (const f of this.fx) {
        x.globalAlpha = Math.max(0, 1 - f.age / (f.label ? 400 : 95));
        sprite(x, 'decay-' + Math.min(5, Math.floor(f.age / 22)), f.x, f.y, f.label ? 57 : 19);
        if (f.label) text(x, f.label, f.x, f.y - 26 - f.age * 0.018, 11, ink, 'center', true);
      }
    x.globalAlpha = 1;
    if (this.drained > 0) {
      x.fillStyle = '#29352b';
      x.fillRect(128, 546, 104, 19);
      text(x, 'CARRIER LOST', 180, 556, 8, cream, 'center', true);
    }
  }
  private drawHardware(x: Ctx, table: Table) {
    const s = table.save,
      st = stationFor(s);
    for (const [i, g] of table.gates.entries()) {
      if (g.collisionFilter.mask) rail(x, g, true);
      else {
        x.setLineDash([2, 4]);
        line(x, g.position.x, 218, g.position.x, 322, '#678e71');
        x.setLineDash([]);
        text(x, 'OPEN', g.position.x, 279, 7, '#325e49', 'center');
      }
      if (s.gateKeys.includes(i)) text(x, '✓', g.position.x + 17, 205, 12, '#325e49');
    }
    for (const sensor of table.sensors) {
      if (sensor.label === 'storm') continue;
      const { x: cx, y: cy } = sensor.position;
      if (sensor.label.startsWith('relay:')) {
        const id = Number(sensor.label.slice(6)),
          next = st.relay[s.mission] === id;
        const done = st.relay.slice(0, s.mission).includes(id);
        const name = 'lamp-' + id + '-' + (next ? 'next' : done ? 'logged' : 'idle');
        if (next) {
          x.strokeStyle = orange;
          x.lineWidth = 1.6;
          x.beginPath();
          x.arc(cx, cy, 26, 0, Math.PI * 2);
          x.stroke();
        }
        if (atlas.naturalWidth) sprite(x, name, cx, cy, 52);
        else {
          x.fillStyle = next ? orange : '#999f8d';
          x.beginPath();
          x.arc(cx, cy, 15, 0, Math.PI * 2);
          x.fill();
          text(x, String(id + 1), cx, cy, 13, ink, 'center');
        }
      } else {
        const isKey = sensor.label.startsWith('gate:'),
          key = Number(sensor.label.slice(5));
        const name = isKey ? (s.gateKeys.includes(key) ? 'key-open' : 'key') : sensor.label;
        sprite(x, name, cx, cy, 43);
        text(
          x,
          isKey ? 'KEY ' + (key + 1) : name.toUpperCase(),
          cx,
          cy + 24,
          7,
          ink,
          'center',
          true,
        );
      }
    }
  }
}
