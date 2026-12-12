import { W, H, type Cell } from './rules';

// The live buttons own HP, focus, and selection. Bake only the stationary glass,
// so tracing a new edge does not repaint forty-two layered atlas backgrounds.
const generations = new WeakMap<HTMLElement, object>();
const common = new Map<string, Promise<HTMLImageElement>>();
function image(name: string, shared = false) {
  const known = common.get(name);
  if (known) return known;
  const img = new Image();
  img.src = './glass/' + name;
  const ready = img.decode().then(() => img);
  if (shared) common.set(name, ready);
  return ready;
}
export function cacheWindow(board: HTMLElement, cells: (Cell | null)[], delay = 0) {
  const gen = {};
  generations.set(board, gen);
  board.classList.remove('baked');
  const bake = async () => {
    if (!board.isConnected || generations.get(board) !== gen) return;
    const mounts = [...new Set(cells.flatMap((c) => (!c || c.kind === 'choir' ? [] : [c.kind])))];
    try {
      const [panes, voices, ...ornaments] = await Promise.all([
        image('panes.webp', true),
        image('voices.webp', true),
        ...mounts.map((m) => image(m + '.svg')),
      ]);
      if (!board.isConnected || generations.get(board) !== gen) return;
      const canvas = board.querySelector('canvas') ?? document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const pitch = Math.max(
        48,
        Math.min(144, Math.round((board.clientWidth / W) * Math.min(2, devicePixelRatio))),
      );
      canvas.width = W * pitch;
      canvas.height = H * pitch;
      canvas.className = 'stationary';
      canvas.setAttribute('aria-hidden', 'true');
      ctx.fillStyle = '#241e27';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const gap = Math.max(1, Math.round(pitch / (board.clientWidth / W))),
        size = pitch - 2 * gap;
      for (const [i, c] of cells.entries()) {
        if (!c) continue;
        const row = ['pink', 'lime', 'gold', 'wild'].indexOf(c.hue);
        const x = (i % W) * pitch + gap,
          y = Math.floor(i / W) * pitch + gap;
        ctx.drawImage(panes, ((i + 1) % 4) * 128, row * 128, 128, 128, x, y, size, size);
        const inset = size * 0.04;
        ctx.drawImage(
          voices,
          0,
          row * 144,
          144,
          144,
          x + inset,
          y + inset,
          size - 2 * inset,
          size - 2 * inset,
        );
        if (c.kind !== 'choir') ctx.drawImage(ornaments[mounts.indexOf(c.kind)], x, y, size, size);
      }
      if (!canvas.parentNode) board.prepend(canvas);
      board.classList.add('baked');
    } catch {
      /* The same art remains visible on the DOM buttons. */
    }
  };
  if (delay) setTimeout(() => void bake(), delay);
  else void bake();
}
