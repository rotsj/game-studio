/** A single coordinate system for the inline, editable textile furniture. */
const paths = {
  stitch: 'M2 18 15 5q5-4 5-1 0 2-4 5L3 19Zm14-12 2-2M3 19c4 3 6-1 10-1',
  chain:
    'm9 15-2 2a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0m2 3 2-2m-5 5 4-4m-1-2 2-2a3.5 3.5 0 1 1 5 5l-4 4a3.5 3.5 0 0 1-5 0',
  pencil: 'm4 15 10-11 5 4L9 19l-6 2Zm9-10 5 4M4 15l5 4',
  pen: 'M4 20 7 9l8-6 5 5-6 9Zm0 0 8-8m3-9 5 5',
  undo: 'M5 5v6h6M5 11c5-8 15-5 14 3-.5 4-3 5-7 5',
  check: 'm3 12 5 5L20 5',
  hint: 'M6 17c0-4-3-4-3-8a7 7 0 0 1 14 0c0 3-4 5-4 8Zm1 3h5m5-7 4 2m-3-6h3',
  clock: 'M7 3h8m-4 0v3m8 1 2-2M11 7a7 7 0 1 1-.01 0M11 10v5l3 1',
  pause: 'M7 5v14m8-14v14',
  locked: 'M6 10V7a5 5 0 0 1 10 0v3M4 10h14v11H4Zm7 4v3',
  rivet: 'M11 2 20 11 11 20 2 11Zm-3 9 3-3 3 3-3 3Z',
  vowel: 'M4 14v-3m6 3v-3m6 3v-3',
  consonant: 'm2 16 6-9m0 9 6-9m0 9 6-9',
  mirror: 'm3 11 5-6v12Zm17 0-5-6v12ZM11 3v17',
  weave: 'm3 5 14 14m-8-16 12 12M4 13l8 8m-9-5L15 4M8 20 20 8M2 9l7-7',
  flourish: 'M2 15q8 6 16-8m-8 9q-5-7-7-6 0 5 7 6Zm4-4q4 2 7-2-2-1-7 2Z',
};
export type Icon = keyof typeof paths;
export const icon = (name: Icon) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;

export const threads = [
  '#9d4736',
  '#355c68',
  '#515375',
  '#927131',
  '#677047',
  '#795063',
];
const marks = [
  'm1 6 4-4m0 4 4-4',
  'm1 3 3 3 4-4',
  'm1 4h7',
  'm1 2 5 5m-2-5 5 5',
  'm2 2v5m4-5v5',
  'm1 4 3-2 4 3',
];
export function bobbin(region: number) {
  const color = threads[region % 6];
  return `<svg viewBox="0 0 64 48" aria-hidden="true"><path d="M7 36q25 6 53-4" fill="none" stroke="${color}" stroke-width="2"/>
  <g transform="rotate(-8 32 24)"><rect x="4" y="13" width="56" height="22" rx="6" fill="#6d4933"/><rect x="6" y="10" width="7" height="28" rx="3" fill="#ba9160" stroke="#674b35"/><rect x="51" y="10" width="7" height="28" rx="3" fill="#c69e6e" stroke="#674b35"/>
  <rect x="12" y="7" width="40" height="33" rx="9" fill="${color}" stroke="#353b40"/><path d="m18 10-1 26m6-27-1 29m6-30-1 30m7-30-2 30m7-30-2 30m7-29-2 29m6-27-1 24" stroke="white" opacity=".24" stroke-width="1.5"/><path d="m13 26 37-8-38 13 38-9" fill="none" stroke="#f6deab" stroke-width="1.3"/></g></svg>`;
}
export function selvedge(region: number) {
  return `<svg class="selvedge" aria-hidden="true" viewBox="0 0 52 8" preserveAspectRatio="none"><path fill="none" stroke="currentColor" stroke-width="1.6" d="${Array.from({ length: 6 }, (_, i) => 'M' + i * 9 + ' 0' + marks[region % 6]).join(' ')}"/></svg>`;
}
export const token =
  '<svg class="token-edge" aria-hidden="true" viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="29" stroke="currentColor" opacity=".38"/><circle cx="32" cy="32" r="26" stroke="currentColor" opacity=".5" stroke-dasharray="2 3"/><path d="M9 33a23 23 0 0 1 15-23" stroke="white" opacity=".6"/></svg>';
export const burstArt =
  '<svg aria-hidden="true" class="thread-flourish" viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="3"><path d="M6 76q37 12 72-40m-41 34q-3-14-14-18 1 13 14 18Zm15-10q14 6 22-4-10-3-22 4Zm6-9q-1-11-8-17-3 9 8 17Zm16-12q12 0 14-9-9 0-14 9Z"/></svg>';
