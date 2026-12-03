import { TOOL } from './content';
const paths: Record<string, string> = {
  teeth: '<path d="M4 30L9 13 16 29 24 11 32 29 40 13 45 30V39H4Z"/><path d="M8 36H40"/>',
  scythe: '<path d="M24 3V42M8 8Q43 1 42 29Q32 15 24 15"/>',
  acid: '<path d="M8 17L13 8 24 12 35 8 41 17 34 30H14Z"/><path d="M24 28Q10 44 24 44Q38 44 24 28Z"/><path d="M15 18L20 21M33 18L28 21"/>',
  frost: '<path d="M24 5V43M7 14L41 34M7 34L41 14M19 9L24 14 29 9M19 39L24 34 29 39"/>',
  ember: '<path d="M24 3Q30 22 36 14Q48 36 30 43H15Q1 32 14 19Q15 31 24 3Z"/>',
  chain: '<path d="M29 3L10 27H23L18 45 39 19H27Z"/>',
  magnet:
    '<path d="M8 7V27Q8 43 24 43Q40 43 40 27V7H30V27Q30 33 24 33Q18 33 18 27V7ZM8 17H18M30 17H40"/>',
  web: '<path d="M24 3V45M3 24H45M8 8L40 40M8 40L40 8M24 10L34 14 38 24 34 34 24 38 14 34 10 24 14 14ZM24 18L30 24 24 30 18 24Z"/>',
  rock: '<path d="M13 7L31 4 43 20 36 39 16 44 4 29Z"/><path d="M13 7L18 24 36 39M18 24L43 20"/>',
  arrow: '<path d="M5 25H42L31 15M42 25L31 35M11 13L19 25 11 37M24 7V42"/>',
  lure: '<path d="M5 21H43V42H5ZM5 21Q7 4 24 5Q41 4 43 21M20 23V31H28V23"/><path d="M11 13L15 10M34 13L30 10"/>',
  trapdoor: '<path d="M5 8H42V39H5ZM10 13L32 5V32L10 40ZM18 23V28"/>',
  spring: '<path d="M5 40H43M10 35L37 29 10 23 37 17 10 11M9 5H39"/>',
  fan: '<circle cx="24" cy="24" r="5"/><path d="M22 18Q3 19 10 6Q25 1 26 18M30 23Q35 5 43 17Q47 32 30 27M23 30Q38 40 24 45Q9 42 19 29M18 24Q5 39 3 25Q6 10 18 20"/>',
  tar: '<path d="M3 32Q10 19 20 26Q22 8 31 22Q45 18 44 35Q26 47 3 32Z"/><circle cx="18" cy="32" r="3"/><circle cx="32" cy="30" r="2"/>',
  prism: '<path d="M24 3L41 24 24 45 7 24ZM24 3V45M7 24H41M4 8L12 16M36 32L44 40"/>',
  cage: '<path d="M6 42V17Q24-5 42 17V42ZM16 42V15M32 42V15M6 31H42M6 19H42"/>',
  alarm: '<path d="M7 34Q14 29 14 17Q14 8 24 8Q34 8 34 17Q34 29 41 34ZM18 39Q24 46 30 39M24 3V8"/>',
  extractor: '<path d="M9 7H39V19L29 30V42H19V30L9 19ZM4 13H44M17 14L24 23 31 14"/>',
  crusher: '<path d="M4 7H44V17H4ZM4 34H44V44H4ZM12 17V34M36 17V34M21 20L24 28 28 20"/>',
  duelist:
    '<path d="M12 14Q12 3 24 3Q36 3 36 14V23L31 29H17L12 23ZM17 35H31M24 29V44M4 7V39M1 30H9"/><circle cx="19" cy="17" r="2"/><circle cx="29" cy="17" r="2"/>',
  charger:
    '<path d="M11 19L3 4 19 13M37 19L45 4 29 13M8 20Q24 5 40 20L35 39H13ZM17 29L22 27M31 29L26 27"/>',
  hexmoth:
    '<path d="M24 23Q3-2 4 17L12 36 24 30Q45 48 44 17Q42-2 24 23ZM24 12V40M18 7L24 14 30 7"/>',
  ooze: '<path d="M3 37Q6 20 16 21Q20-4 31 18Q42 17 45 37Q24 47 3 37Z"/><circle cx="19" cy="28" r="3"/><circle cx="31" cy="28" r="3"/>',
  bombimp:
    '<circle cx="24" cy="30" r="15"/><path d="M21 15V8H29M29 8Q36 10 37 2M34 3L43 9M15 27L21 30M33 27L27 30"/>',
  medic: '<path d="M10 18L24 3 38 18 34 39H14ZM17 26H31M24 19V33M7 43H41"/>',
  warden: '<path d="M24 3L42 11V29L24 45 6 29V11ZM24 10V36M13 19H35"/>',
  necromancer:
    '<path d="M7 15L24 5 41 15V41L24 33 7 41ZM24 5V33M12 21L19 17M29 17L36 21M13 28L19 25M29 25L35 28"/>',
  meteor: '<path d="M38 3L20 13 4 35 13 44 35 28 45 10 28 21Z"/><circle cx="16" cy="33" r="7"/>',
  nova: '<path d="M24 2L29 17 44 8 34 23 47 30 31 31 32 46 24 35 14 46 17 31 2 30 14 23 4 8 19 17Z"/>',
  lightning: '<path d="M31 2L8 25H22L14 46 40 19H27ZM4 5L9 10M41 37L46 42"/>',
  boulder:
    '<circle cx="28" cy="25" r="17"/><path d="M1 14H11M1 25H7M1 35H12M24 14L35 22 29 34 17 28Z"/>',
  vortex:
    '<path d="M43 24Q43 4 22 4Q3 4 4 26Q6 44 26 43Q42 42 39 24Q36 11 24 12Q11 14 13 26Q16 36 27 34Q35 29 29 23Q24 18 21 25"/>',
  rewind: '<path d="M7 5H39V43H7ZM25 5V43M19 24H3L11 16M3 24L11 32M30 24H34"/>',
  frenzy:
    '<path d="M35 3Q4 15 20 36Q30 45 43 35Q34 49 17 43Q-2 34 6 14Q14-2 35 3Z"/><path d="M29 13L24 26 33 23 29 36 42 18 33 20Z"/>',
  panic:
    '<path d="M5 13L11 4 20 13 28 4 37 13 44 7V31Q24 52 5 31ZM13 20L21 24M35 20L27 24M14 32Q24 39 34 32"/>',
};
export function symbol(id: string, cls = '') {
  const t = TOOL[id];
  return `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true"><g fill="${t?.color ?? '#eae2f0'}" fill-opacity=".22" stroke="${t?.color ?? '#eae2f0'}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">${paths[id] ?? paths.teeth}</g></svg>`;
}
export const cover = `<svg class="cover" viewBox="0 0 440 360" aria-hidden="true"><defs><radialGradient id="moon"><stop stop-color="#eae2f0"/><stop offset="1" stop-color="#a855f7" stop-opacity="0.72"/></radialGradient><linearGradient id="tower" x2="0" y2="1"><stop stop-color="#433063"/><stop offset="1" stop-color="#221833"/></linearGradient></defs><circle cx="316" cy="91" r="69" fill="url(#moon)"/><path d="M0 240L59 201 107 220 164 170 214 207 285 185 369 223 440 197V360H0Z" fill="#221833"/><path d="M52 287V142H46L80 85 112 142H105V271M326 275V120H319L351 56 386 120H378V286" fill="url(#tower)" stroke="#09060e" stroke-width="6"/><path d="M107 324V186L131 186 131 170 156 170 156 186 182 186 182 160 209 160 209 186 235 186 235 166 262 166 262 186 289 186 289 174 318 174 318 324Z" fill="#221833" stroke="#09060e" stroke-width="6"/><path d="M165 326V255Q211 205 258 255V326" fill="#130d1c" stroke="#433063" stroke-width="10"/><path d="M170 253L180 280 191 250 204 274 216 247 228 274 243 250 252 279" fill="#eae2f0"/><path d="M175 320L188 301 200 321 214 298 228 321 241 302 251 321" fill="#eae2f0"/><g fill="#a855f7"><path d="M69 164Q80 147 91 164V191H69Z"/><path d="M339 143Q350 125 363 143V173H339Z"/><path d="M129 216L153 220V240L129 234ZM269 218L293 213V234L269 240Z"/></g><path d="M191 170V91H183L220 31 257 91H249V170" fill="url(#tower)" stroke="#09060e" stroke-width="6"/><path d="M208 102Q220 89 232 102V130H208Z" fill="#ef4444"/><path d="M220 32V7L252 16 220 25" fill="#ef4444"/><g stroke="#433063" stroke-width="3" opacity=".7"><path d="M117 201H313M117 255H158M267 255H312M117 287H157M268 287H314M68 216H96M339 200H368M130 202V215M283 190V211M150 259V279M290 260V281"/></g><path d="M36 103Q48 83 62 103Q74 80 86 99L62 92 61 113Z M265 55Q276 36 289 52Q301 30 315 49L289 44 290 64Z" fill="#09060e"/><g transform="translate(324 280) rotate(-8)"><path d="M-37 45L-27-8-41-32-11-19 14-23 39-35 30-4 40 45Z" fill="#221833" stroke="#a855f7" stroke-width="4"/><path d="M-25-5L-7 3-21 12M25-5L7 3 21 12" fill="#ef4444" stroke="#09060e" stroke-width="2.5"/><path d="M-22 26Q0 42 22 24" fill="none" stroke="#eae2f0" stroke-width="4"/><path d="M-12 29L-8 39-3 32M10 30L13 38 19 28" fill="#eae2f0"/></g><path d="M0 344Q92 315 147 342Q225 324 279 345Q376 322 440 343V360H0Z" fill="#130d1c"/></svg>`;
