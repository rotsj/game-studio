import { chainDamage, W, H, type Cell, type Kind } from './rules';
import type { Active } from './session';

export const chapter = [
  'The Cinder Chapel',
  'The Iron Chapel',
  'The Vesper Chapel',
  'The Furnace Chapel',
  'The Sovereign Chapel',
  'The Final Chapel',
];
export const instructions: Partial<Record<Kind, string>> = {
  seal: 'Break each seal one layer at a time.',
  armor: 'Sing three or more voices to pierce armor.',
  rescue: 'Link three or more voices to open a cage.',
  ember: 'Quench embers before pressure reaches twelve.',
  boss: 'Sing three or more voices to strike the crowned glass.',
  switch: 'Include switches in a chain to light them.',
};
export function symbol(id: string, css = '') {
  return `<svg class="symbol ${css}" viewBox="0 0 24 24" aria-hidden="true"><use href="./glass/symbols.svg#${id}"/></svg>`;
}

export function marks(c: Cell | null) {
  if (!c) return '';
  const mount =
    c.kind === 'choir'
      ? ''
      : `<i class="mount" style="background-image:url('./glass/${c.kind}.svg')"></i>`;
  const layers = c.hp
    ? `<span class="layer-count" aria-hidden="true"><b>${c.hp}</b><i style="--layers:${Math.min(4, c.hp)}"></i></span>`
    : '';
  return `<span class="pane ${c.hue}"><i class="voice"></i>${mount}</span>${layers}`;
}

export function cellButton(c: Cell | null, i: number) {
  return `<button data-cell="${i}" aria-label="${cellName(c, i)}" aria-pressed="false" ${c ? '' : 'disabled'}>${marks(c)}</button>`;
}
export function cellName(c: Cell | null, i: number) {
  return `${c ? c.hue + ' ' + c.kind + (c.hp ? ', ' + c.hp + ' layers' : '') : 'Unlit recess'}, row ${Math.floor(i / W) + 1}, column ${(i % W) + 1}`;
}

export function settlePlan(a: Active) {
  const removed = new Set<number>(),
    damaged = new Set<number>();
  for (const i of a.path) {
    const cell = a.cells[i]!;
    const damage = chainDamage(cell.kind, a.path.length, a.loadout);
    if (damage >= (cell.hp ?? 1)) removed.add(i);
    else if (damage) damaged.add(i);
  }
  const moves = new Map<number, number | null>();
  for (let col = 0; col < W; col++) {
    const positions = Array.from({ length: H }, (_, row) => (H - 1 - row) * W + col).filter(
      (i) => a.cells[i],
    );
    const kept = positions.filter((i) => !removed.has(i));
    positions.forEach((i, n) => moves.set(i, kept[n] ?? null));
  }
  return { removed, damaged, moves };
}

export function updateGlass(board: HTMLElement, before: Active, after: Active, reduced: boolean) {
  const { removed, damaged, moves } = settlePlan(before);
  const buttons = board.querySelectorAll<HTMLButtonElement>('[data-cell]');
  board.querySelectorAll('.outgoing').forEach((n) => n.remove());
  for (const [to, from] of moves) {
    if (from === to && !damaged.has(from)) continue;
    const b = buttons[to],
      c = after.cells[to];
    b.innerHTML = marks(c);
    b.setAttribute('aria-label', cellName(c, to));
    const pane = b.firstElementChild as HTMLElement;
    if (reduced) {
      b.animate(
        [
          { outline: '2px solid #ffe0aa', outlineOffset: '-3px' },
          { outline: '2px solid transparent', outlineOffset: '-3px' },
        ],
        220,
      );
      continue;
    }
    if (from !== null && from !== to) {
      const distance = (to - from) / W;
      pane.animate([{ transform: `translateY(-${distance * 100}%)` }, { transform: 'none' }], {
        duration: 120,
        delay: 80,
        fill: 'backwards',
        easing: 'ease-out',
      });
    } else if (from === null)
      pane.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 120,
        delay: 80,
        fill: 'backwards',
      });
    if (from !== null && damaged.has(from)) pane.classList.add('chipped');
  }
  if (reduced) return;
  for (const i of removed) {
    const cell = before.cells[i]!;
    const ghost = document.createElement('div');
    ghost.className = 'outgoing';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.cssText = `left:${((i % W) / W) * 100}%;top:${(Math.floor(i / W) / H) * 100}%`;
    ghost.innerHTML = marks(cell);
    if (cell.kind === 'rescue') ghost.classList.add('released');
    board.append(ghost);
    const animation = ghost.animate(
      [{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }],
      200,
    );
    animation.onfinish = () => ghost.remove();
  }
}
