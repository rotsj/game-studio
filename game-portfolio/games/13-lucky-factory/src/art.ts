import type { Family } from './factory';
const shapes: Record<Family, string> = {
  coin: '<circle cx="40" cy="40" r="24"/><path d="M40 21V59M49 28H34L30 38 49 43 45 53H29"/>',
  fruit:
    '<path d="M40 27Q15 10 17 44Q19 67 39 59Q62 68 64 42Q65 15 40 27Z"/><path d="M40 27L46 10 60 13"/>',
  gear: '<path d="M29 12H51L54 23 66 28V51L54 56 49 68H28L24 56 12 51V29L24 23Z"/><circle cx="40" cy="40" r="12"/>',
  power: '<path d="M42 8L17 43H36L32 72 65 32H45L52 8Z"/>',
  wild: '<path d="M40 38C9 6 3 48 30 45C4 68 48 82 40 51C70 76 82 33 50 40C76 8 32 1 40 38Z"/>',
  worker:
    '<circle cx="40" cy="25" r="14"/><path d="M19 63V46L32 39 40 48 49 39 62 46V63ZM20 23H60L54 8H28Z"/>',
  seed: '<path d="M40 67V34Q15 39 13 16Q39 10 40 34Q45 9 68 14Q69 39 40 40"/>',
  ore: '<path d="M25 14H55L70 41 51 67H26L10 42Z"/><path d="M25 14L32 42 51 67M55 14L32 42 10 42M32 42H70"/>',
  animal:
    '<path d="M19 45Q10 26 29 23L33 12 42 20 53 16 61 30 70 34 60 40Q60 62 34 64L20 58Z"/><circle cx="50" cy="30" r="2"/><path d="M31 63V72M45 63V72"/>',
  tool: '<path d="M19 13L13 28 26 40 37 34 58 66 69 58 45 29 48 16 32 9 35 23 27 29Z"/>',
  crate:
    '<path d="M13 21L40 10 68 22V59L40 71 13 59Z"/><path d="M13 21L40 34 68 22M40 34V71M26 16L54 28V43"/>',
  star: '<path d="M40 7L49 29 73 31 55 47 61 71 40 58 18 71 24 47 6 31 30 29Z"/>',
};
export function icon(f: Family) {
  return `<svg viewBox="0 0 80 80" aria-hidden="true"><g fill="${['coin', 'power', 'star'].includes(f) ? '#ffd942' : ['fruit', 'animal'].includes(f) ? '#ff6454' : ['gear', 'ore', 'tool'].includes(f) ? '#a4cbd0' : '#a9d94c'}" stroke="#231c16" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${shapes[f]}</g></svg>`;
}
export const cabinet = `<svg viewBox="0 0 400 330" aria-hidden="true"><path fill="#26231b" d="M35 26H338V304H35Z"/><path fill="#ffeeac" d="M52 45H321V225H52Z"/><path fill="#ff941b" d="M65 60H308V205H65Z"/><path fill="#26231b" d="M137 60H147V205H137ZM226 60H236V205H226Z"/><circle cx="99" cy="126" r="26" fill="#ffde3c"/><path d="M184 90L158 128 182 128 175 168 217 115H193L204 90Z" fill="#fff5c8"/><path d="M273 95L282 116 303 118 286 133 291 155 273 143 254 155 259 133 243 118 264 116Z" fill="#a9dc43"/><path fill="#ffde3c" d="M60 246H237V281H60Z"/><circle cx="283" cy="263" r="20" fill="#fa4e3e"/><path d="M338 196H365V118" stroke="#26231b" stroke-width="14" fill="none"/><circle cx="365" cy="102" r="23" fill="#fa4e3e" stroke="#26231b" stroke-width="8"/><path d="M61 307V326M310 307V326" stroke="#26231b" stroke-width="18"/></svg>`;
