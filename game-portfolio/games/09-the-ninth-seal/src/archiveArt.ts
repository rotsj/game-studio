import { h } from 'vue';

export const folio = (index: number) => String(index + 1).padStart(2, '0');
export const platePath = (index: number, id: string) => './archive/records/' + folio(index) + '-' + id + '.webp';
export const coverPath = (index: number) => './archive/covers/' + folio(index) + '.webp';
export function thumbnail(index: number, id: string) {
  return h('span', { class: 'thumbnail', 'aria-hidden': 'true', style: {
    backgroundPosition: ((id.charCodeAt(0) - 97) * 20) + '% ' + (index / 11 * 100) + '%',
  } });
}
export function conclusionSeal(index: number, part: number, extra = '') {
  return h('span', { class: ['conclusion-seal', extra], 'aria-hidden': 'true', style: {
    backgroundPosition: (part * 50) + '% ' + (index / 11 * 100) + '%',
  } });
}
const paths = {
  records: 'M4 5h6l2 3h8v11H4z M6 2h7l2 3h5',
  compare: 'M3 5h7v13H3z M14 7h7v13h-7z M8 12h8',
  seal: 'M6 4h12v2c0 3-3 4-3 7l4 4v3H5v-3l4-4c0-3-3-4-3-7z M5 17h14',
  pin: 'M8 3h8l-1 6 3 4v1H6v-1l3-4z M12 14v7',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 14v3',
  pause: 'M8 4v16 M16 4v16',
  view: 'M10 3H4v6 M14 3h6v6 M4 15v6h6 M20 15v6h-6',
};
export function icon(name: keyof typeof paths) {
  return h('svg', { viewBox: '0 0 24 24', class: 'bureau-icon', 'aria-hidden': 'true', focusable: 'false' }, [
    h('path', { d: paths[name], fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
  ]);
}
