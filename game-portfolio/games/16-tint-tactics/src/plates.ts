import master from './symbols.svg?raw';
import {
  ANCHOR,
  WILD,
  value,
  DIRECTIONS,
  type Direction,
  type State,
} from './rules';

const colours = [
  '#367865',
  '#b75d48',
  '#e3c071',
  '#586f91',
  '#99617d',
  '#92a76e',
  '#53577d',
  '#ba764a',
];
const marks = [
  'M20 33h8',
  'M19 32h10m-9 2h8',
  'M20 35l4-5 4 5Z',
  'M17 33l4-3 4 3 4-3',
  'M19 33l5-3 5 3-5 3Z',
  'M18 34l3-4 3 4 3-4 3 4',
  'M19 30v5m4-5v5m4-5v5',
  'M17 32h4l3 3 3-3h4',
];
const level = (n: number) => (n < 3 ? n - 1 : Math.round(Math.log2(n / 3)) + 2);
export const symbols = master
  .replace('<svg ', '<svg class="symbol-library" aria-hidden="true" ')
  .replace(
    '</defs>',
    colours
      .map(
        (_, i) =>
          `<symbol id="t-v${i}" viewBox="0 0 48 48"><use href="#t-block" width="48" height="48"/><path d="${marks[i]}" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></symbol>`,
      )
      .join('') + '</defs>',
  );
export const use = (id: string, size = 48, x = 0, y = 0) =>
  `<use href="#t-${id}" x="${x}" y="${y}" width="${size}" height="${size}"/>`;
export const icon = (id: string) =>
  `<svg aria-hidden="true" viewBox="0 0 48 48">${use(id)}</svg>`;
export const plate = (d: Direction, outline = false) =>
  `<svg aria-hidden="true" viewBox="0 0 48 48"><g transform="rotate(${DIRECTIONS.indexOf(d) * 90} 24 24)">${use(outline ? 'outline' : 'arrow')}</g></svg>`;

export function tileLabel(n: number) {
  if (!n) return 'Empty';
  if (n === -1) return 'Stop';
  if (n === -2) return 'Glass';
  if (n === WILD) return 'Wild';
  return n > ANCHOR ? `Anchor ${value(n)}` : String(value(n));
}
export function face(n: number, fractured = false) {
  if (!n) return '';
  if (n === -1) return use('stop');
  if (n === -2) return use(fractured ? 'fracture' : 'glazing');
  if (n === WILD)
    return `<g style="--pigment:#645c69">${use('block')}${use('wild', 38, 5, 4)}</g>`;
  const num = value(n),
    rank = level(num),
    i = rank % colours.length;
  const ink = [2, 5].includes(i) ? '#293c30' : '#fff3d4';
  const digits = String(num).length;
  return `<g style="--pigment:${colours[i]};color:${ink}">${use('v' + i)}
    <text class="tile-value" x="24" y="28.4" text-anchor="middle" fill="currentColor" font-size="${digits <= 2 ? 22 : Math.min(18, 56 / digits)}">${num}</text>
    ${rank >= 8 ? `<path d="M10 10h${Math.min(16, rank - 5)}m-2 2h2" stroke="currentColor"/>` : ''}
    ${n > ANCHOR ? use('pin', 13, 30, 1) : ''}</g>`;
}

export type Transition = { before: State; after: State; reverse: boolean };
type Cue = { dir: Direction; from: number; to: number } | null;
const xy = (i: number, w: number) => [(i % w) * 80, Math.floor(i / w) * 80];
function cells(s: State, tween?: Transition) {
  const snapshot = tween?.before ?? s;
  return snapshot.board
    .map((n, i) => {
      if (!n) return '';
      const [x, y] = xy(i, s.puzzle.w);
      const m = tween?.after.last.find((v) => v.from === i);
      const [tx, ty] = xy(m?.to ?? i, s.puzzle.w);
      const crack = n === -2 && !!tween && tween.after.board[i] !== -2;
      const movement = m
        ? ` class="travel" style="--dx:${tx - x}px;--dy:${ty - y}px"`
        : '';
      return `<g transform="translate(${x} ${y})"><g${movement}><g data-tile="${i}" aria-label="${tileLabel(n)}"><g transform="scale(1.666667)">${face(n, crack)}</g></g></g></g>`;
    })
    .join('');
}
export function board(
  s: State,
  cue: Cue,
  hint: Direction | null,
  tween?: Transition,
  blocked?: Direction,
) {
  const w = s.puzzle.w,
    W = w * 80,
    H = s.puzzle.h * 80;
  const slots = s.board
    .map((_, i) => {
      const [x, y] = xy(i, w);
      return `<g data-cell="${i}" transform="translate(${x} ${y})">${use('slot', 80)}</g>`;
    })
    .join('');
  const row = s.phase % s.puzzle.h;
  const lock =
    s.puzzle.family === 4
      ? `<g aria-label="Row ${row + 1} closed to horizontal moves"><rect x="2" y="${row * 80 + 2}" width="${W - 4}" height="76" rx="8" fill="none" stroke="#733f2d" stroke-width="4" stroke-dasharray="9 3"/>${use('gate', 19, 2, row * 80 + 1)}${use('gate', 19, W - 21, row * 80 + 1)}</g>`
      : '';
  const ring = (i: number, cls: string) => {
    const [x, y] = xy(i, w);
    return `<rect class="${cls}" x="${x + 4}" y="${y + 4}" width="72" height="72" rx="7"/>`;
  };
  let guide = '';
  if (cue) {
    const [x, y] = xy(cue.from, w),
      [tx, ty] = xy(cue.to, w);
    const d =
      DIRECTIONS[
        (DIRECTIONS.indexOf(cue.dir) + (s.puzzle.family === 5 ? s.phase : 0)) %
          4
      ];
    // Put the input stencil on the outgoing edge, clear of the printed value.
    const ax = x + 40 + (tx - x) * 0.35,
      ay = y + 40 + (ty - y) * 0.35;
    guide = `<g data-testid="onboarding-cue">${ring(cue.from, 'cue-ring')}
       <g transform="translate(${ax - 9} ${ay - 9})"><rect width="18" height="18" rx="4" fill="#f3e5c4" stroke="#394e3d"/>
       <g transform="rotate(${DIRECTIONS.indexOf(d) * 90} 9 9)">${use('outline', 18)}</g></g></g>`;
  }
  const bloom =
    tween && !tween.reverse
      ? tween.after.last
          .filter((m) => m.merged)
          .map((m) => {
            const [x, y] = xy(m.to, w);
            return `<g class="bloom">${use('splash', 80, x, y)}</g>`;
          })
          .join('')
      : '';
  return `<svg class="slab ${tween ? 'transition' : ''} ${tween?.reverse ? 'reverse' : ''} ${blocked ? 'blocked blocked-' + blocked : ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${w} by ${s.puzzle.h} sliding puzzle. ${s.board.map(tileLabel).join(', ')}">
   ${slots}<g class="settled">${cells(s)}</g>
   ${tween ? `<g class="previous" aria-hidden="true">${cells(s, tween)}</g>` : ''}
   ${bloom}${lock}${guide}<g class="drag-preview-layer"></g></svg>
   ${hint ? `<div class="hint-tab" aria-label="Hint: ${hint}">${plate(hint)}</div>` : ''}`;
}
