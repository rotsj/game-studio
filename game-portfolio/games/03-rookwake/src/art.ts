// The same relief cuts appear at playing size, on the logbook, and on the app icon.
const cuts = {
  rook: 'boat',
  lantern: 'lantern',
  lighthouse: 'lighthouse',
  shield: 'ward',
  rock: 'reef',
  storm: 'storm',
} as const;
const tools = {
  flag: '<path d="M11 54V8m4 5c12-6 21 5 38-1l-9 10 8 6c-16 7-25-5-37 1z" fill="#e58664" stroke="currentColor" stroke-width="2.8"/><path d="M18 45h27m-26 5h16" stroke="currentColor" stroke-width="2.5"/>',
  heart:
    '<path d="M6 22l10 20 17 9 16-9 10-20-26 9z" fill="currentColor"/><path d="M12 17l20 7 19-7M32 34v12" fill="none" stroke="currentColor" stroke-width="4"/>',
  pause: '<path d="M24 15v34m16-34v34" stroke="currentColor" stroke-width="7"/>',
  sound:
    '<path d="M10 26h11l15-12v36L21 38H10z" fill="currentColor"/><path d="M43 23q11 9 0 18m6-25q18 16 0 32" fill="none" stroke="currentColor" stroke-width="3"/>',
  muted:
    '<path d="M10 26h11l15-12v36L21 38H10z" fill="currentColor"/><path d="m43 25 14 14m0-14L43 39" stroke="currentColor" stroke-width="3"/>',
  arrow:
    '<path d="M10 32h42L38 19m14 13L38 46" fill="none" stroke="currentColor" stroke-width="4"/>',
  wait: '<path d="M16 9h32M16 54h32M21 11v9q3 7 12 12 10 6 10 14v6m0-41v9q-3 7-12 12-10 6-10 14v6" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="m25 20 7 8 7-8zm-1 29 8-11 8 11z" fill="currentColor"/>',
  chart:
    '<path d="m7 16 16-6 18 7 16-6v37l-16 6-18-7-16 6zm16-6v37m18-30v37" fill="none" stroke="currentColor" stroke-width="3.5"/>',
  close: '<path d="m17 17 30 30m0-30L17 47" stroke="currentColor" stroke-width="4"/>',
  star: '<path d="m32 4 7 18 19 2-15 12 4 21-15-11-16 11 5-21L6 24l19-2Z" fill="currentColor"/>',
  bearing:
    '<path d="m32 5 6 21 21 6-21 6-6 21-6-21-21-6 21-6Z" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="m32 5 6 21-6 6zM5 32l21 6 6-6zm27 27-6-21 6-6zm27-27-21-6-6 6z" fill="currentColor"/>',
} as const;
export type Mark = keyof typeof tools | keyof typeof cuts;
export function icon(mark: Mark, cls = '') {
  if (mark in cuts)
    return `<img class="art ${cls}" src="./plates/${cuts[mark as keyof typeof cuts]}.svg" alt="" draggable="false">`;
  return `<svg class="art ${cls}" viewBox="0 0 64 64" aria-hidden="true">${tools[mark as keyof typeof tools]}</svg>`;
}
const coasts = ['salt-spit', 'quay-mouth', 'gale-reach', 'skerry', 'windward', 'storm-shelf'];
export const coast = (mission: number) => `./plates/${coasts[Math.floor(mission / 3)]}.webp`;
