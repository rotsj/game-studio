export type IconName =
  | 'amber'
  | 'moon'
  | 'prism'
  | 'pause'
  | 'play'
  | 'leaf'
  | 'settings'
  | 'arrow'
  | 'heart'
  | 'hand'
  | 'close'
  | 'risk';
const base = (content: string, className = '') =>
  `<svg class="${className}" viewBox="0 0 48 48" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`;
export function icon(name: IconName, className = '') {
  const art: Record<IconName, string> = {
    amber:
      '<path d="M24 5c7 9 11 14 11 21a11 11 0 1 1-22 0c0-7 4-12 11-21Z"/><path d="M24 20v14M19 28l5 6 5-6"/>',
    moon: '<path d="M35 31A15 15 0 0 1 17 10a15 15 0 1 0 18 21Z"/>',
    prism: '<path d="m24 5 16 31H8L24 5Z"/><path d="m18 27 6-12 6 12"/>',
    pause: '<path d="M16 10v28M32 10v28"/>',
    play: '<path fill="currentColor" stroke="none" d="m17 10 22 14-22 14V10Z"/>',
    leaf: '<path d="M39 8C19 8 9 17 9 35c18 0 28-10 30-27Z"/><path d="M10 36c8-10 15-15 26-22"/>',
    settings:
      '<circle cx="24" cy="24" r="5"/><path d="M24 5v6m0 26v6M5 24h6m26 0h6M10.6 10.6l4.2 4.2m18.4 18.4 4.2 4.2m0-26.8-4.2 4.2M14.8 33.2l-4.2 4.2"/>',
    arrow: '<path d="m10 24 17-14M10 24l17 14M11 24h27"/>',
    heart: '<path d="M24 39S8 30 8 18a9 9 0 0 1 16-6 9 9 0 0 1 16 6c0 12-16 21-16 21Z"/>',
    hand: '<path d="M19 42V25a3 3 0 0 1 6 0v4-15a3 3 0 0 1 6 0v15-10a3 3 0 0 1 6 0v13l2-4a3 3 0 0 1 5 3l-5 10a9 9 0 0 1-8 5h-5a7 7 0 0 1-7-7Z"/>',
    close: '<path d="m12 12 24 24m0-24L12 36"/>',
    risk: '<path d="M24 5 43 40H5L24 5Z"/><path d="M24 18v10m0 6v1"/>',
  };
  return base(art[name], className);
}
