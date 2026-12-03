/** Original inline art for Wordweft's linen-and-thread identity. */
const ink = '#1e2433';
const linen = '#f5efe4';
const canvas = '#e8dfd0';
const madder = '#c85a32';
const kingfisher = '#2b7a78';
const lip = '#c9bda8';

const tile = (x: number, y: number, letter: string, fill = linen) =>
  `<g transform="translate(${x} ${y})"><rect y="2" width="64" height="64" rx="6" fill="${lip}"/><rect width="64" height="64" rx="6" fill="${fill}" stroke="${ink}" stroke-width="1.5"/><text x="32" y="44" text-anchor="middle" fill="${ink}" font-family="Georgia,serif" font-size="38" font-weight="700">${letter}</text></g>`;

export const titleArt = `<svg class="weave-art" viewBox="0 0 420 350" role="img" aria-label="A small woven crossword on a linen loom">
  <rect x="12" y="16" width="396" height="314" rx="6" fill="${canvas}"/>
  <path d="M39 54H381M39 296H381" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>
  <path d="M62 65V285M88 65V285M114 65V285M140 65V285M166 65V285M192 65V285M218 65V285M244 65V285M270 65V285M296 65V285M322 65V285M348 65V285" stroke="${ink}" stroke-width="1"/>
  <path d="M43 118C91 91 127 143 175 117S257 91 305 117 360 142 387 121V156C348 177 305 128 257 155S175 179 127 153 74 130 43 154Z" fill="${madder}"/>
  <path d="M43 162C91 136 127 188 175 162S257 136 305 162 360 187 387 166V201C348 222 305 173 257 200S175 224 127 198 74 175 43 199Z" fill="${kingfisher}"/>
  <path d="M43 206C91 180 127 232 175 206S257 180 305 206 360 231 387 210V245C348 266 305 217 257 244S175 268 127 242 74 219 43 243Z" fill="${madder}"/>
  <g transform="translate(81 91) rotate(-4)">
    ${tile(0,0,'W')} ${tile(67,0,'E',canvas)} ${tile(134,0,'F')} ${tile(201,0,'T',canvas)}
    ${tile(67,67,'A',canvas)} ${tile(67,134,'R')}
  </g>
  <path d="M49 270C87 241 115 289 149 269S210 247 238 270" fill="none" stroke="${kingfisher}" stroke-width="6" stroke-linecap="round"/>
  <path d="M245 274L345 229" stroke="${ink}" stroke-width="8" stroke-linecap="round"/>
  <path d="M338 232L360 221 345 244Z" fill="${madder}" stroke="${ink}" stroke-width="1.5"/>
  <circle cx="245" cy="274" r="8" fill="${canvas}" stroke="${ink}" stroke-width="3"/>
</svg>`;

export const spoolArt = (accent: string) => `<svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="29" fill="${accent}" stroke="${ink}" stroke-width="1.5"/><circle cx="36" cy="36" r="10" fill="${canvas}" stroke="${ink}" stroke-width="1.5"/><path d="M12 30C25 22 47 50 61 42M12 42C25 34 47 62 61 54" fill="none" stroke="${linen}" stroke-width="3"/></svg>`;

export const ghostHand = `<svg viewBox="0 0 88 104" aria-hidden="true"><path d="M44 94V45c0-6 9-6 9 0v19m0-31c0-7 10-7 10 0v29m0-20c0-7 10-7 10 0v25m-29-8-7-8c-5-5-12 2-7 8l13 17c4 5 9 8 15 8h10c10 0 15-7 15-17V47" fill="${linen}" fill-opacity=".86" stroke="${ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 22C25 8 47 7 59 17" fill="none" stroke="${madder}" stroke-width="3" stroke-linecap="round"/><path d="M55 12l5 8-9 1" fill="${madder}"/></svg>`;
