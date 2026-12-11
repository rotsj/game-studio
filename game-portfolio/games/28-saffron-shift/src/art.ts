import { RECIPES, type Equipment } from './rules';

type Cut = 'book' | 'rail' | 'cook' | 'ready' | 'scorch';

export function dish(id: number, cut: Cut = 'rail') {
  const col = id % 4;
  const atlas = cut === 'book' || cut === 'rail' ? cut : 'pass';
  const x = cut === 'book' ? (col % 2) * 100 : (col * 100) / 3;
  const y =
    cut === 'book' ? Math.floor(col / 2) * 100 : cut === 'ready' ? 50 : cut === 'scorch' ? 100 : 0;
  return `<span aria-hidden="true" class="dish cut-${cut}" style="background-image:url('./bistro/${RECIPES[id].station}-${atlas}.webp');background-position:${x}% ${y}%"></span>`;
}

const symbols: Record<string, string> = {
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  home: '<path d="M3 10l9-7 9 7M5 10v10h14V10m-10 10v-7h6v7"/>',
  vip: '<path d="m3 7 5 4 4-7 4 7 5-4-2 11H5zM6 21h12"/>',
  allergy: '<path d="M12 3c2 4 7 5 8 5 0 7-4 11-8 13-4-2-8-6-8-13 0 0 5-1 8-5zM8 12l3 3 5-6"/>',
  grill: '<path d="M4 14h16l-2 4H6zm2-3 3-6m2 6 3-6m2 6 3-6M8 18v3m8-3v3"/>',
  oven: '<path d="M3 18v-7a9 7 0 0 1 18 0v7zm3-4v-3a6 4 0 0 1 12 0v3zM8 21h8"/>',
  pot: '<path d="M4 9q8-4 16 0-8 4-16 0zm1 2 1 7q6 4 12 0l1-7M4 11H2v4h3m15-4h2v4h-3"/>',
  warming: '<path d="M4 13q2-8 8-8t8 8zm8-8V2M7 17h10M5 20h14"/>',
  bell: '<path d="M3 17h18M5 15a7 7 0 0 1 14 0zm6-11h2m-1 0v3"/>',
  sharp: '<path d="M4 18 16 5l4-1-1 5-8 7-2-2-4 6z"/>',
  backup: '<path d="M4 20h16M7 16c-5-6 4-8 5-14 1 5 10 9 5 14-2 3-8 3-10 0z"/>',
};
export function mark(key: string | Equipment) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" class="symbol" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${symbols[key]}</svg>`;
}
export const shopArt = () =>
  '<img class="shop-art" src="./bistro/evening-pass.webp" alt="The evening bistro under its striped awning" width="900" height="1100">';
