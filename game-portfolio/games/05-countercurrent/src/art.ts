import type { Course } from './rules';

/** An original harbour regatta print. Distant forms use quiet washes; the hero
 * carries the hull's cockpit, paired foils and orange deck inlay from the race. */
export function coverArt() {
  const pines = Array.from({ length: 34 }, (_, i) => {
    const x = (i * 93) % 560,
      y = 101 + (Math.sin(x * 0.025) * 0.5 + 0.5) * 16,
      s = 3 + (i % 6);
    return '<path d="M' + x + ' ' + y + 'l' + s + ' -' + s * 2 + ' ' + s + ' ' + s * 2 + 'Z"/>';
  }).join('');
  const ripples = Array.from({ length: 130 }, (_, i) => {
    const x = (i * 137) % 600,
      y = 136 + ((i * 83) % 193),
      l = 2 + ((i * 37) % 29);
    return '<path d="M' + x + ' ' + y + 'q' + l * 0.6 + ' 1 ' + l + ' -2"/>';
  }).join('');
  return `<svg class="cover-art" viewBox="0 0 600 355" preserveAspectRatio="xMidYMid slice" role="img" aria-label="An orange hydrofoil sweeps past the striped harbour light">
  <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#b8d2cf"/><stop offset="1" stop-color="#f8dfa8"/></linearGradient>
  <linearGradient id="sea" x1="0" x2=".8" y2="1"><stop stop-color="#72b4bb"/><stop offset=".48" stop-color="#4184a5"/><stop offset="1" stop-color="#224d78"/></linearGradient>
  <pattern id="paper-grain" width="17" height="19" patternUnits="userSpaceOnUse"><path d="m1 4 3-.8m4 9 2-.4m4-8 1.5-.5" stroke="#fff4cc" opacity=".17" stroke-width=".7"/></pattern></defs>
  <path fill="url(#sky)" d="M0 0h600v162H0z"/><circle cx="430" cy="58" r="36" fill="#f3cf86"/>
  <path fill="#f3e4be" d="M0 51q112-13 185-2-75 3-185 9zM299 35q90-6 202-2-69 2-202 4zM415 76q88-8 185-7v6q-90 1-185 5z"/>
  <path fill="#92afa9" d="m0 112 74-47 41 13 40-23 42 13 25-11 71 42 63-17 63 17 58-43 47 17 27-16 49 23v63H0z"/>
  <path fill="#789c9d" d="m0 117 74-45-15 17 32-9-33 34 110-49 29 9-33 7-14 17 81-33 47 35 33 8 56-23 62 20 64-43-24 28 51-15 30 18 40-17v60H0z"/>
  <path fill="#587c7c" d="m0 118 65-10 42 7 28-8 73 12 55-16 62 12 92-10 83 11 100-22v39H0z"/>
  <g fill="#4a7173">${pines}</g><path fill="url(#sea)" d="M0 120q141-4 272 4t328-5v236H0z"/>
  <g stroke="#c9ded1" stroke-width="1.1" fill="none" opacity=".57">${ripples}</g>
  <path fill="#c6bd94" d="m600 93-57 12-55 2-17 8-82 10-18 7 75 4 41-7 49-3 64 1z"/>
  <path fill="#606e6e" d="m600 111-101 4-25 8-70 5-33 4 9 6 76-5 41-6 57 2 46-5z"/>
  <path fill="#7e8d70" d="m600 95-58 15-54 1-15 6 62-2 65-10z"/>
  <g transform="translate(422,125)"><path fill="#374c57" d="m-11 1 4-46 12-1 6 46z"/><path fill="#efd9ac" d="m-9 0 3-44h7L4 0z"/><path fill="#c75e3b" d="m-8-13 15-2-2-12-12 1z"/><path fill="#243f52" d="M-9-42H7v-4H-9zM-7-55l7-7 7 7z"/><path fill="#d3b88a" d="M-5-54h10v8H-5z"/><path fill="#324c56" d="M-1-54h2v8h-2z"/><path stroke="#354d53" fill="none" d="M-10-49v6H9v-6m-19 2H9"/></g>
  <path fill="#c0d8c8" d="M-35 295q157 1 239-36t132-62l-8 22q-85 76-210 97L-15 327z"/>
  <path fill="#e1e4c9" d="M-9 300q153-3 260-57-83 58-252 74zM128 347q106-65 178-118l-15 22q-38 48-118 91z"/>
  <g fill="none" stroke="#e1e7d0" stroke-linecap="round"><path d="M-8 339q137-7 246-70m-121 78q98-30 164-94" stroke-width="3"/><path d="M-12 283q176 5 272-59M143 354q103-49 162-114"/></g>
  <g transform="translate(292,220) rotate(-23)">
   <path fill="#254e65" opacity=".63" d="M-97 28q57-20 142-18l70-19-26 20q-86 26-168 29z"/>
   <path fill="#224959" d="m-55 0-19 29 10 5 32-30zm75-7-7 24 11 2L38-7z"/>
   <path fill="#e8d8a6" d="m-110 21 108 7-15 6-84-5zm97-8 86-4-10 6-75 3z"/>
   <path fill="#bd573a" d="m-96-6 36-16 104-4 92 9-54 20-142 16z"/>
   <path fill="#f29650" d="m-88-8 33-14 103-5 85 10-129 16-75 7z"/>
   <path fill="#f5bd77" d="m-64-17 62-9 64-2 70 11-126 11-56 2z"/>
   <path fill="#354a56" d="m-93 3 21 13L69-1l61-14-47 20-142 18-31-10z"/>
   <path fill="#f1e0bb" d="m-82 7 27 5 124-16-30 8-98 13-21-5z"/>
   <path fill="#263e50" d="m-35-20 17-11 31-4 30 9-16 7-63 7z"/>
   <path fill="#87b3b6" d="m-14-29 22-4 20 6-32 5z"/><path fill="#456472" d="m-30-20 11-8 11 7-22 4z"/>
   <path fill="#faf0c7" d="m-37-15 62-6-5 2-58 7z"/><path fill="#30495a" d="m48-18 29-3-7 2-22 3z"/>
   <path stroke="#534d47" stroke-width="2" d="m-72-9 14-4m-10 7 14-4m-10 7 14-4"/>
  </g><path fill="url(#paper-grain)" d="M0 0h600v355H0z"/></svg>`;
}

export function courseChart(c: Course) {
  const dots = c.gates.map((g) => [14 + (g.z / c.length) * 172, 30 - g.x * 13]);
  return `<svg class="course-chart" viewBox="0 0 200 60" aria-label="Gate positions along the course" role="img">
  <path d="M6 9h188M6 30h188M6 51h188" fill="none" stroke="#a9b5b2" stroke-dasharray="2 4"/>
  <polyline points="8,30 ${dots.map((a) => a.join(',')).join(' ')} 193,30" fill="none" stroke="#446a78" stroke-width="1.5"/>
  ${dots.map(([x, y], i) => `<circle data-chart-gate="${i}" cx="${x}" cy="${y}" r="2.7" fill="#ee854d" stroke="#354f5a"/>`).join('')}</svg>`;
}
