import { HERO } from './content';
import frames from '../public/theatre/portraits.json';

// A small print sheet keeps the toolbar independent of the renderer lifecycle.
export function portrait(key: string, cls = '') {
  const n = (frames as Record<string, number>)[key];
  return `<i aria-hidden="true" class="cutout ${cls}" style="background-position:${((n % 8) * 100) / 7}% ${(Math.floor(n / 8) * 100) / 7}%"></i>`;
}
export function symbol(id: string, cls = '') {
  return portrait(id + '-idle', cls);
}
export const cover =
  '<img class="cover" width="1200" height="688" src="./theatre/poster.webp" alt="A ramshackle turreted castle beneath a full harvest moon">';

export function traits(id: string) {
  const h = HERO[id];
  const kinds = [
    [h.boss, 'boss'],
    [h.flying, 'flight'],
    [h.hidden, 'stealth'],
    [h.healer, 'heal'],
    [h.engineer, 'engineer'],
    [h.armor > 1, 'armor'],
  ] as const;
  return kinds
    .filter(([show]) => show)
    .map(
      ([, name]) =>
        `<svg class="print-trait" role="img" aria-label="${name}"><use href="./theatre/traits.svg#${name}"/></svg>`,
    )
    .join('');
}
