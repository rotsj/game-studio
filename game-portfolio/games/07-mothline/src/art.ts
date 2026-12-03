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
export function coverArt() {
  return `<svg viewBox="0 0 440 280" class="cover-art" aria-hidden="true"><defs><radialGradient id="moon"><stop stop-color="#efe8d8"/><stop offset=".62" stop-color="#efe8d8" stop-opacity=".76"/><stop offset="1" stop-color="#7ce0c3" stop-opacity=".04"/></radialGradient><linearGradient id="wing" x2="1" y2="1"><stop stop-color="#7ce0c3"/><stop offset="1" stop-color="#efe8d8"/></linearGradient></defs><rect width="440" height="280" rx="24" fill="#141020"/><circle cx="220" cy="105" r="89" fill="url(#moon)"/><path d="M158 105q62-35 124 0M164 126q56-23 112 0M178 70q42 25 84 0" fill="none" stroke="#7ce0c3" stroke-opacity=".24"/><g fill="none" stroke="#7ce0c3" stroke-width="2" stroke-opacity=".48"><path d="M0 238C56 188 82 200 125 252s75 3 95-34c20 37 52 86 95 34s69-64 125-14"/><path d="M0 256C52 224 94 225 144 276M440 256c-52-32-94-31-144 20"/><path d="M55 243c15-26 22-37 41-54m289 54c-15-26-22-37-41-54"/></g><g transform="translate(220 142)" stroke="#141020" stroke-width="3"><path fill="url(#wing)" d="M-8 4C-116-72-164 17-75 65c27 15 54-18 67-61Z"/><path fill="url(#wing)" d="M8 4C116-72 164 17 75 65 48 80 21 47 8 4Z"/><g fill="none" stroke="#141020" stroke-width="2" opacity=".72"><path d="M-10 6-91 9M-8 10-72 43M-16 0-85-27M10 6 91 9M8 10 72 43M16 0 85-27"/><path d="M-45-18-52 42M45-18 52 42"/></g><g fill="#141020" stroke="#efe8d8" stroke-width="2"><circle cx="-68" cy="13" r="10"/><circle cx="68" cy="13" r="10"/></g><circle cx="-68" cy="13" r="4" fill="#f4a236"/><circle cx="68" cy="13" r="4" fill="#f4a236"/><path fill="#f4a236" d="M0-24c13 19 13 52 0 70-13-18-13-51 0-70Z"/><circle cy="-27" r="8" fill="#efe8d8"/></g><g fill="#7ce0c3" fill-opacity=".35"><ellipse cx="50" cy="205" rx="30" ry="9" transform="rotate(-30 50 205)"/><ellipse cx="390" cy="205" rx="30" ry="9" transform="rotate(30 390 205)"/><ellipse cx="112" cy="247" rx="28" ry="8" transform="rotate(22 112 247)"/><ellipse cx="328" cy="247" rx="28" ry="8" transform="rotate(-22 328 247)"/></g></svg>`;
}
