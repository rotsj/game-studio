import { tileAt, visible, type Run } from './rules';
const terrainColors: Record<string, string> = {
  floor: '#344c3a',
  stairs: '#68745a',
  trap: '#53392d',
  chest: '#3f4930',
  shop: '#444c37',
  shrine: '#3b5650',
  secret: '#374a37',
  water: '#244c55',
  ash: '#553a32',
  mirror: '#52616a',
  briar: '#274832',
  door: '#624c31',
};
export function paintDungeon(canvas: HTMLCanvasElement, r: Run) {
  const size = 40,
    w = r.width * size,
    h = r.height * size,
    dpr = Math.min(3, devicePixelRatio || 1);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const c = canvas.getContext('2d')!;
  c.scale(dpr, dpr);
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#101c18';
  c.fillRect(0, 0, w, h);
  const cell = (x: number, y: number) => {
    const at = { x, y },
      current = visible(r, at),
      seen = current || r.discovered.includes(`map-${r.floor}-${x}-${y}`),
      t = tileAt(r, at),
      px = x * size,
      py = y * size;
    c.fillStyle = !seen ? '#15221b' : t === 'wall' ? '#25382c' : (terrainColors[t] ?? '#344c3a');
    c.fillRect(px + 1, py + 1, size - 2, size - 2);
    if (!seen) return;
    c.globalAlpha = current ? 1 : 0.4;
    if (t === 'wall') {
      c.fillStyle = '#40513a';
      c.fillRect(px + 2, py + 2, 36, 5);
      c.fillStyle = '#18291f';
      c.fillRect(px + 19, py + 9, 2, 18);
      c.fillRect(px + 1, py + 28, 38, 3);
      c.globalAlpha = 1;
      return;
    }
    c.fillStyle = '#ffffff07';
    c.fillRect(px + 4 + ((x * 7 + y * 13) % 13), py + 7 + ((x * 3 + y * 7) % 17), 10, 3);
    c.strokeStyle = '#c2b77a';
    c.lineWidth = 2;
    if (t === 'stairs') {
      for (let i = 0; i < 5; i++) {
        c.fillStyle = i % 2 ? '#d6c48b' : '#59664b';
        c.fillRect(px + 7 + i * 2, py + 5 + i * 6, 27 - i * 3, 4);
      }
    }
    if (t === 'chest') {
      c.fillStyle = '#aa7638';
      c.fillRect(px + 8, py + 14, 24, 17);
      c.fillStyle = '#e7b958';
      c.fillRect(px + 8, py + 11, 24, 7);
      c.fillRect(px + 18, py + 15, 5, 10);
      c.strokeRect(px + 8, py + 11, 24, 20);
    }
    if (t === 'trap') {
      c.fillStyle = '#d7744c';
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(px + 7 + i * 9, py + 29);
        c.lineTo(px + 11 + i * 9, py + 17);
        c.lineTo(px + 15 + i * 9, py + 29);
        c.fill();
      }
    }
    if (t === 'shrine') {
      c.fillStyle = '#b6d0af';
      c.fillRect(px + 17, py + 8, 6, 23);
      c.fillRect(px + 10, py + 15, 20, 5);
      c.fillStyle = '#819c72';
      c.fillRect(px + 7, py + 31, 26, 4);
    }
    if (t === 'shop') {
      c.fillStyle = '#e4b64c';
      c.fillRect(px + 7, py + 9, 26, 7);
      c.fillStyle = '#b95c3c';
      c.fillRect(px + 7, py + 16, 26, 16);
      c.fillStyle = '#f2d485';
      c.fillRect(px + 14, py + 20, 12, 4);
    }
    if (t === 'water') {
      c.strokeStyle = '#6aa8af';
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(px + 5, py + 10 + i * 9);
        c.lineTo(px + 17, py + 14 + i * 9);
        c.lineTo(px + 34, py + 10 + i * 9);
        c.stroke();
      }
    }
    if (t === 'briar') {
      c.strokeStyle = '#80a65c';
      c.beginPath();
      c.moveTo(px + 7, py + 30);
      c.lineTo(px + 28, py + 9);
      c.moveTo(px + 15, py + 21);
      c.lineTo(px + 9, py + 11);
      c.moveTo(px + 23, py + 16);
      c.lineTo(px + 32, py + 23);
      c.stroke();
    }
    if (t === 'ash') {
      c.fillStyle = '#da633d';
      c.fillRect(px + 12, py + 24, 6, 4);
      c.fillRect(px + 24, py + 12, 4, 5);
      c.fillRect(px + 19, py + 17, 6, 4);
    }
    if (t === 'mirror') {
      c.fillStyle = '#8da9ac';
      c.fillRect(px + 10, py + 7, 20, 27);
      c.fillStyle = '#d1e2cd';
      c.fillRect(px + 14, py + 10, 3, 17);
    }
    if (t === 'door') {
      c.fillStyle = '#9c7137';
      c.fillRect(px + 7, py + 3, 26, 34);
      c.fillStyle = '#29291f';
      c.fillRect(px + 17, py + 17, 7, 10);
    }
    if (t === 'secret') {
      c.fillStyle = '#dbc76c';
      c.fillRect(px + 19, py + 19, 3, 3);
    }
    c.globalAlpha = 1;
  };
  for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) cell(x, y);
  for (const e of r.enemies) {
    if (!visible(r, e)) continue;
    const x = e.x * size,
      y = e.y * size,
      boss = e.behavior.startsWith('boss-');
    c.fillStyle = '#162019aa';
    c.beginPath();
    c.ellipse(x + 20, y + 33, 14, 5, 0, 0, 7);
    c.fill();
    c.fillStyle = boss
      ? '#bd753e'
      : e.behavior === 'reflect' || e.behavior === 'ray'
        ? '#a9c4ba'
        : e.behavior.includes('fire')
          ? '#de633e'
          : '#98825a';
    c.fillRect(x + (boss ? 6 : 11), y + 12, boss ? 28 : 20, boss ? 20 : 16);
    c.fillRect(x + 8, y + 8, 5, 11);
    c.fillRect(x + 27, y + 8, 5, 11);
    c.fillStyle = '#e4ce73';
    c.fillRect(x + 14, y + 17, 4, 4);
    c.fillRect(x + 24, y + 17, 4, 4);
    c.fillStyle = '#2c211b';
    c.fillRect(x + 17, y + 26, 7, 3);
    c.fillStyle = '#b34c38';
    c.fillRect(x + 5, y + 36, 30, 3);
    c.fillStyle = '#e9bb6a';
    c.fillRect(x + 5, y + 36, 30 * Math.max(0, e.hp / e.maxHp), 3);
    if (e.aim) {
      c.strokeStyle = '#ff7655';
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
  const px = r.player.x * size,
    py = r.player.y * size;
  c.fillStyle = '#0c1710';
  c.beginPath();
  c.ellipse(px + 20, py + 33, 15, 5, 0, 0, 7);
  c.fill();
  c.fillStyle = '#c85e38';
  c.beginPath();
  c.moveTo(px + 20, py + 9);
  c.lineTo(px + 7, py + 33);
  c.lineTo(px + 31, py + 33);
  c.closePath();
  c.fill();
  c.fillStyle = '#e4d2a1';
  c.fillRect(px + 15, py + 7, 12, 12);
  c.fillStyle = '#516649';
  c.fillRect(px + 13, py + 5, 15, 5);
  c.fillStyle = '#f3cf5e';
  c.fillRect(px + 30, py + 18, 5, 8);
  c.fillStyle = '#ffe7a1';
  c.fillRect(px + 31, py + 19, 3, 4);
  c.fillStyle = '#b5bba0';
  c.fillRect(px + 5, py + 15, 3, 18);
}
export const entranceArt = `<svg viewBox="0 0 400 320" aria-hidden="true"><path fill="#273c2d" d="M0 0H400V320H0Z"/><path fill="#45593d" d="M25 0H375V320H25Z"/><path fill="#17231b" d="M78 320V141Q78 33 200 33Q322 33 322 141V320Z"/><path fill="#314a34" d="M113 320V150Q113 66 200 66Q287 66 287 150V320Z"/><path fill="#101b15" d="M145 320V165Q145 105 200 105Q255 105 255 165V320Z"/><path fill="#a86a35" d="M20 248H78V263H20ZM322 248H380V263H322Z"/><path fill="#e5a744" d="M34 244Q9 211 48 184Q75 217 60 244ZM338 244Q319 213 352 188Q379 220 366 244Z"/><path fill="#d5613b" d="M173 320L187 252H211L227 320Z"/><path fill="#e7cf9c" d="M188 234H211V256H188Z"/><path fill="#8d9c71" d="M184 230H213V239H184Z"/><path fill="#f4c952" d="M223 273H235V291H223Z"/><path stroke="#6c7b50" stroke-width="5" fill="none" d="M5 15Q68 23 49 102Q12 150 58 183M386 8Q339 42 362 115Q392 166 348 193"/></svg>`;
