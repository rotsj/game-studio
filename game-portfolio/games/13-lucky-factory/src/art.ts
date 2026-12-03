import type { Family } from './factory';

const shapes: Record<Family, string> = {
  coin: '<circle cx="40" cy="40" r="24"/><path d="M40 21V59M49 28H34L30 38 49 43 45 53H29"/>',
  fruit:
    '<path d="M40 27Q15 10 17 44Q19 67 39 59Q62 68 64 42Q65 15 40 27Z"/><path d="M40 27L46 10 60 13"/>',
  gear: '<path d="M29 12H51L54 23 66 28V51L54 56 49 68H28L24 56 12 51V29L24 23Z"/><circle cx="40" cy="40" r="12" fill="#f2efe9"/>',
  power: '<path d="M42 8L17 43H36L32 72 65 32H45L52 8Z"/>',
  wild: '<path d="M40 38C9 6 3 48 30 45C4 68 48 82 40 51C70 76 82 33 50 40C76 8 32 1 40 38Z"/>',
  worker:
    '<circle cx="40" cy="25" r="14"/><path d="M19 63V46L32 39 40 48 49 39 62 46V63ZM20 23H60L54 8H28Z"/>',
  seed: '<path d="M40 67V34Q15 39 13 16Q39 10 40 34Q45 9 68 14Q69 39 40 40"/>',
  ore: '<path d="M25 14H55L70 41 51 67H26L10 42Z"/><path d="M25 14L32 42 51 67M55 14L32 42 10 42M32 42H70"/>',
  animal:
    '<path d="M19 45Q10 26 29 23L33 12 42 20 53 16 61 30 70 34 60 40Q60 62 34 64L20 58Z"/><circle cx="50" cy="30" r="2" fill="#161616"/><path d="M31 63V72M45 63V72"/>',
  tool: '<path d="M19 13L13 28 26 40 37 34 58 66 69 58 45 29 48 16 32 9 35 23 27 29Z"/>',
  crate:
    '<path d="M13 21L40 10 68 22V59L40 71 13 59Z"/><path d="M13 21L40 34 68 22M40 34V71M26 16L54 28V43"/>',
  star: '<path d="M40 7L49 29 73 31 55 47 61 71 40 58 18 71 24 47 6 31 30 29Z"/>',
};

const familyFill: Record<Family, string> = {
  coin: '#f2efe9',
  fruit: '#e63928',
  gear: '#1d5bbf',
  power: '#1d5bbf',
  wild: '#e63928',
  worker: '#e2ddd3',
  seed: '#f2efe9',
  ore: '#e2ddd3',
  animal: '#e63928',
  tool: '#1d5bbf',
  crate: '#e2ddd3',
  star: '#1d5bbf',
};

export function icon(f: Family) {
  return `<svg viewBox="0 0 80 80" aria-hidden="true"><g fill="${familyFill[f]}" stroke="#161616" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${shapes[f]}</g></svg>`;
}

export const ghostHand = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 6v19l-5-4a4 4 0 0 0-5 6l10 13c2 2 5 4 9 4h8c5 0 9-4 9-9V21a3 3 0 0 0-6 0v4-6a3 3 0 0 0-6 0v5-7a3 3 0 0 0-6 0v6V6a3 3 0 0 0-6 0Z" fill="#f2efe9" stroke="#161616" stroke-width="3" stroke-linejoin="round"/></svg>`;

export const cabinet = `<svg viewBox="0 0 400 280" aria-hidden="true">
  <rect x="34" y="26" width="308" height="226" rx="6" fill="#161616"/>
  <rect x="26" y="18" width="308" height="226" rx="6" fill="#e2ddd3" stroke="#161616" stroke-width="4"/>
  <rect x="44" y="36" width="272" height="132" rx="4" fill="#f2efe9" stroke="#161616" stroke-width="3"/>
  <line x1="135" y1="36" x2="135" y2="168" stroke="#161616" stroke-width="3"/>
  <line x1="226" y1="36" x2="226" y2="168" stroke="#161616" stroke-width="3"/>
  <circle cx="89" cy="102" r="28" fill="#e63928" stroke="#161616" stroke-width="3.5"/>
  <path d="M89 83V121M99 90H83L79 101 99 106 94 117H78" fill="none" stroke="#f2efe9" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M183 68L158 106H179L172 138L207 95H186L195 68Z" fill="#1d5bbf" stroke="#161616" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M271 70L280 91L302 93L285 108L290 130L271 118L252 130L257 108L240 93L262 91Z" fill="#e2ddd3" stroke="#161616" stroke-width="3.5" stroke-linejoin="round"/>
  <rect x="44" y="186" width="184" height="36" rx="4" fill="#1d5bbf" stroke="#161616" stroke-width="3"/>
  <rect x="54" y="196" width="110" height="16" rx="2" fill="#f2efe9"/>
  <circle cx="282" cy="204" r="20" fill="#e63928" stroke="#161616" stroke-width="3"/>
  <path d="M334 166H364V94" fill="none" stroke="#161616" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="364" cy="78" r="20" fill="#e63928" stroke="#161616" stroke-width="4"/>
  <path d="M62 244V264M298 244V264" stroke="#161616" stroke-width="12" stroke-linecap="round"/>
</svg>`;
