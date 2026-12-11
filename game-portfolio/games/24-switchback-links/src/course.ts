import { gatePos, type Hole, type Terrain } from './rules';
import frames from './frames.json';

export const landscapes: Record<Terrain, { title: string; note: string }> = {
  fairway: {
    title: 'The Home Meadow',
    note: 'Clipped turf gives a long, even roll. Draw adds a gentle rightward curve.',
  },
  sand: {
    title: 'Ochre Dunes',
    note: 'The combed bunkers slow the ball. A short approach keeps the next lie predictable.',
  },
  water: {
    title: 'Stillwater Reach',
    note: 'The contour pools take a ball. Skip carries one continuous water crossing per shot.',
  },
  ice: {
    title: 'Frost Hollow',
    note: 'Ice preserves speed. Leave extra room for the ball to slow before the cup.',
  },
  bank: {
    title: 'The Stone Cut',
    note: 'The dark bank faces turn the ball. Bank retains more speed after rail contact.',
  },
  wind: {
    title: 'Vane Heights',
    note: 'Read the vanes before crossing the wind field. Windcut resists the crosswind.',
  },
};
const kinds = Object.keys(landscapes) as Terrain[];
const loaded = new Map<string, HTMLImageElement>();
let layer: HTMLCanvasElement | undefined;
let cacheKey = '';
export function loadArt(redraw: () => void) {
  for (const name of ['materials', 'hardware', 'stock']) {
    const img = new Image();
    img.onload = () => {
      loaded.set(name, img);
      cacheKey = '';
      redraw();
    };
    img.src = './grounds/' + name + '.webp';
  }
}
type Ctx = CanvasRenderingContext2D;
function line(c: Ctx, points: number[][], color: string, width = 1) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}
function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  c.fillStyle = color;
  c.fill();
}
function stamp(c: Ctx, text: string, x: number, y: number, size: number, color: string) {
  c.fillStyle = color;
  c.font = 'bold ' + size + 'px ui-monospace, monospace';
  c.fillText(text, x, y);
}
function ground(c: Ctx, h: Hole, alt: boolean) {
  c.fillStyle = '#e3dfc8';
  c.fillRect(0, 0, 320, 430);
  const paper = loaded.get('stock');
  if (paper) c.drawImage(paper, 0, 0, 320, 430);
  c.fillStyle = '#273c31';
  c.fillRect(15, 21, 290, 388);
  const tiles = loaded.get('materials');
  for (const z of h.zones) {
    c.save();
    c.beginPath();
    c.rect(z.x, z.y, z.w, z.h);
    c.clip();
    const i = kinds.indexOf(z.kind);
    c.fillStyle = ['#4a8156', '#dfc388', '#448283', '#c7dcd3', '#475843', '#819864'][i];
    c.fillRect(z.x, z.y, z.w, z.h);
    if (tiles) {
      const sx = (i % 3) * 256,
        sy = (Math.floor(i / 3) * 2 + (h.id % 2)) * 256;
      for (let y = z.y; y < z.y + z.h; y += 92)
        for (let x = z.x; x < z.x + z.w; x += 92)
          c.drawImage(tiles, sx, sy, 256, 256, x, y, 92, 92);
    }
    if (z.kind === 'fairway') {
      // Wide alternating mower passes. Each crest is continuous over the entire plan.
      for (let i = -9; i < 20; i++) {
        c.beginPath();
        c.moveTo(-80, 52 * i);
        c.bezierCurveTo(68, 52 * i + 102, 143, 52 * i + 126, 352, 52 * i + 17);
        c.strokeStyle = 'rgba(236,227,162,.075)';
        c.lineWidth = 24;
        c.stroke();
      }
      // Fairway cut and the fringe share physics. The broad changes in mowing tone
      // have soft unoutlined edges, distinct from the hard ruled hazard rectangles.
      c.save();
      c.beginPath();
      c.moveTo(21, 407);
      c.bezierCurveTo(23, 344, 59, 333, 62, 289);
      c.bezierCurveTo(67, 226, 32, 191, 83, 143);
      c.bezierCurveTo(117, 108, 164, 124, h.cup - 48, 67);
      c.bezierCurveTo(h.cup - 26, 22, h.cup + 38, 27, h.cup + 44, 65);
      c.bezierCurveTo(310, 135, 233, 140, 224, 207);
      c.bezierCurveTo(210, 285, 129, 274, 134, 346);
      c.bezierCurveTo(137, 385, 101, 398, 89, 410);
      c.closePath();
      c.fillStyle = 'rgba(214,219,158,.13)';
      c.fill();
      c.restore();
      c.save();
      c.fillStyle = 'rgba(238,236,194,.26)';
      c.font = 'italic 30px Georgia,serif';
      c.fillText(String(h.id + 1).padStart(2, '0'), 29, 62);
      stamp(c, 'PAR ' + h.par, 31, 74, 6.7, '#d2dbad');
      c.restore();
      for (const [cx, cy, rx, ry] of [
        [-15, 88, 80, 103],
        [343, 277, 83, 109],
        [55, 465, 89, 95],
      ]) {
        for (let j = 0; j < 7; j++) {
          c.beginPath();
          c.ellipse(cx, cy, rx + j * 5, ry + j * 6, -0.29, 0, Math.PI * 2);
          c.strokeStyle = 'rgba(22,58,40,.19)';
          c.lineWidth = 0.55;
          c.stroke();
        }
      }
      // Clipped rough at the perimeter and a mown apron at the true capture point.
      for (let t = 0; t < 230; t++) {
        const y = 25 + ((t * 113 + h.id * 19) % 377),
          left = t % 2 === 0;
        const far = Math.abs(Math.sin(y / 88 + (left ? 1 : 3))) * 7;
        const x = left ? 19 + (((t * 7) % 9) * far) / 9 : 301 - (((t * 7) % 9) * far) / 9;
        line(
          c,
          [
            [x - 1, y - 1.7],
            [x, y],
            [x + 1, y - 2.4],
          ],
          'rgba(29,73,46,.42)',
          0.65,
        );
      }
      c.save();
      c.translate(h.cup, h.cupY);
      c.rotate(-0.34);
      ellipse(c, 0, 0, 40, 28, 'rgba(197,210,142,.27)');
      c.strokeStyle = 'rgba(227,236,183,.48)';
      c.lineWidth = 0.7;
      c.beginPath();
      c.ellipse(0, 0, 38.5, 26.5, 0, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    } else {
      c.lineWidth = 1.3;
      c.strokeStyle = z.kind === 'ice' ? '#829e93' : '#38523f';
      c.strokeRect(z.x + 0.65, z.y + 0.65, z.w - 1.3, z.h - 1.3);
      c.lineWidth = 0.85;
      c.strokeStyle = z.kind === 'water' ? '#c6dbbd' : '#f1deae';
      c.strokeRect(z.x + 2.4, z.y + 2.4, z.w - 4.8, z.h - 4.8);
      if (z.kind === 'bank') {
        // Stone coping sits inside the trim, leaving the collision face exposed.
        for (const y of [z.y + 6, z.y + z.h - 6]) sprite(c, 'nose', z.x + z.w / 2, y, z.w - 5, 6);
        const edge = z.x < 160 ? z.x + z.w - 1 : z.x + 1;
        line(
          c,
          [
            [edge, z.y],
            [edge, z.y + z.h],
          ],
          '#182e25',
          2,
        );
      }
      if (z.kind === 'wind') {
        for (let y = z.y + 17; y < z.y + z.h - 6; y += 29)
          for (let x = z.x + 19; x < z.x + z.w - 12; x += 41) {
            const dir = Math.sign(h.wind);
            if (dir) {
              line(
                c,
                [
                  [x - dir * 7, y],
                  [x + dir * 6, y],
                  [x + dir * 2, y - 3],
                ],
                '#486847',
                1,
              );
              line(
                c,
                [
                  [x - dir * 4, y],
                  [x - dir * 7, y - 3],
                ],
                '#486847',
                1,
              );
            } else ellipse(c, x, y, 1.6, 1.6, '#516d4c');
          }
      }
    }
    c.restore();
  }
  // Graduations stay on the stock, outside the physical course.
  for (let i = 0; i <= 380; i += 5) {
    const len = i % 25 === 0 ? 4.5 : 1.7;
    line(
      c,
      [
        [10 - len, 24 + i],
        [10, 24 + i],
      ],
      '#6d7963',
      0.55,
    );
    line(
      c,
      [
        [310, 24 + i],
        [310 + len, 24 + i],
      ],
      '#6d7963',
      0.55,
    );
  }
  stamp(c, 'S W   /   G R O U N D S   S U R V E Y', 17, 14, 6.4, '#3b5945');
  stamp(c, String(h.id + 1).padStart(2, '0') + '   /   48', 250, 14, 7, '#3b5945');
  stamp(c, alt ? '▲  ALTERNATE TEE' : '●  STANDARD TEE', 17, 423, 7, '#3b5945');
  stamp(c, '0', 236, 422, 6, '#3b5945');
  stamp(c, '20 YD', 278, 422, 6, '#3b5945');
  line(
    c,
    [
      [243, 417],
      [243, 420],
      [274, 420],
      [274, 417],
    ],
    '#3b5945',
    1,
  );
  const tee = { x: alt ? h.alt.x : h.tee, y: alt ? h.alt.y : h.teeY };
  for (const side of [-1, 1]) {
    ellipse(c, tee.x + side * 13, tee.y + 2, 2.6, 2, '#36563c');
    ellipse(c, tee.x + side * 13, tee.y, 2, 2, alt ? '#e2a65c' : '#f1e7ba');
  }
}
export type Patch = { x: number; y: number; w: number; h: number };
export function drawGround(c: Ctx, h: Hole, alt: boolean, patches?: Patch[]) {
  const key = h.id + '/' + alt;
  if (cacheKey !== key || !layer) {
    layer ??= document.createElement('canvas');
    layer.width = 640;
    layer.height = 860;
    const ctx = layer.getContext('2d')!;
    ctx.scale(2, 2);
    ground(ctx, h, alt);
    cacheKey = key;
  }
  if (!patches) {
    c.drawImage(layer, 0, 0, 320, 430);
    return;
  }
  for (const r of patches) {
    const x = Math.max(0, Math.floor(r.x)),
      y = Math.max(0, Math.floor(r.y));
    const w = Math.min(320 - x, Math.ceil(r.x + r.w) - x),
      height = Math.min(430 - y, Math.ceil(r.y + r.h) - y);
    if (w > 0 && height > 0) c.drawImage(layer, x * 2, y * 2, w * 2, height * 2, x, y, w, height);
  }
}
export function sprite(c: Ctx, id: keyof typeof frames, x: number, y: number, w: number, h = w) {
  const image = loaded.get('hardware');
  if (!image) return false;
  const [sx, sy, sw, sh, px, py] = frames[id];
  c.drawImage(image, sx, sy, sw, sh, x - (px * w) / sw, y - (py * h) / sh, w, h);
  return true;
}
export function markers(c: Ctx, h: Hole, clock: number, flag: number) {
  for (const gate of h.gates) {
    const p = gatePos(gate, clock / 60);
    // Both rule rectangles are 32 × 18 regardless of travel direction.
    if (!sprite(c, gate.axis === 'x' ? 'gate-x' : 'gate-y', p.x, p.y, 32, 32)) {
      c.fillStyle = '#815b39';
      c.fillRect(p.x - 16, p.y - 9, 32, 18);
    }
  }
  if (!sprite(c, 'cup', h.cup, h.cupY, 25)) ellipse(c, h.cup, h.cupY, 11, 11, '#193a2a');
  if (!sprite(c, ('flag' + flag) as keyof typeof frames, h.cup, h.cupY, 39)) {
    line(
      c,
      [
        [h.cup, h.cupY],
        [h.cup, h.cupY - 30],
        [h.cup + 13, h.cupY - 26],
        [h.cup, h.cupY - 23],
      ],
      '#c95032',
      2,
    );
  }
}
