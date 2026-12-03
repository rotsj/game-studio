export const glyph = (name: string, cls = '') => {
  const paths: Record<string, string> = {
    lock: 'M8 11V8a4 4 0 0 1 8 0v3M6 11h12v10H6zM12 15v3',
    unlock: 'M8 11V8a4 4 0 0 1 8-1M6 11h12v10H6zM12 15v3',
    roll: 'M5 8a8 8 0 0 1 14 0M19 3v5h-5M19 16a8 8 0 0 1-14 0M5 21v-5h5',
    pause: 'M8 5v14M16 5v14',
    settings: 'M4 7h16M4 17h16M9 4v6M15 14v6',
    arrow: 'M4 12h16M14 6l6 6-6 6',
    check: 'M5 12l5 5L20 6',
    diamond: 'M12 3l9 9-9 9-9-9zM3 12h18M12 3l-4 9 4 9 4-9z',
    velvetGlove: 'M7 21l-3-7q0-3 3-1V6q2-3 3 0V4q2-3 3 0v2q2-3 3 0v3q3-2 3 1v6l-3 5z',
    wireCutter: 'M7 3l4 9-6 8M17 3l-4 9 6 8M8 13h8',
    falseBadge: 'M12 3l8 4v7q-2 6-8 8-6-2-8-8V7zM8 12l3 3 5-6',
    luckyCharm: 'M12 4q-9-4-8 5l8 3q-4 9 5 8l-1-8q9 4 5-5z',
    gallery: 'M3 4h18v16H3zM6 16l5-7 4 5 3-3',
    mint: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 6v12M8 9h8M8 15h8',
    observatory: 'M3 13L16 4l5 6-13 9zM11 17l-2 5M14 16l4 6',
    archive: 'M5 3h14v18H5zM8 7h8M8 12h8M8 17h6',
    conservatory: 'M12 22V10M12 16Q1 14 3 5q9 0 9 8M12 12Q22 12 21 3q-9 0-9 9',
    casino: 'M12 3l9 9-9 9-9-9z',
  };
  return `<svg class="glyph ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] ?? paths.diamond}"/></svg>`;
};
export const pips = (value: number) => {
  const positions: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  return `<svg class="pips" viewBox="0 0 60 60" aria-hidden="true">${positions[value].map((i) => `<circle cx="${14 + (i % 3) * 16}" cy="${14 + Math.floor(i / 3) * 16}" r="4.3" fill="currentColor"/>`).join('')}</svg>`;
};
export const hand = `<svg class="ghost-hand" viewBox="0 0 48 64" aria-hidden="true"><path d="M16 34V10q0-7 6-7t6 7v17q5-6 9 1 7-2 8 5v13L33 60H20L5 44q-5-7 1-10 4-2 10 5" fill="var(--ink)" stroke="var(--bg)" stroke-width="2"/><path d="M22 11v17" fill="none" stroke="var(--accent)" stroke-width="2"/></svg>`;
export const vault = (
  large = false,
) => `<svg class="vault-art ${large ? 'large' : ''}" viewBox="0 0 360 310" aria-hidden="true">
  <path d="M32 280V111L180 20l148 91v169M48 280V120L180 40l132 80v160M64 280V130l116-70 116 70v150" fill="none" stroke="var(--accent)" stroke-opacity=".35"/>
  <path d="M0 278h360M13 286h334M30 294h300" stroke="var(--accent)" stroke-opacity=".4"/>
  <rect x="81" y="94" width="198" height="182" rx="12" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.5"/>
  <rect x="91" y="104" width="178" height="162" rx="12" fill="var(--bg)" stroke="var(--accent)" stroke-opacity=".4"/>
  <path d="M102 129h17v-14M258 129h-17v-14M102 241h17v14M258 241h-17v14" fill="none" stroke="var(--accent)"/>
  <circle cx="180" cy="183" r="62" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>
  <circle cx="180" cy="183" r="53" fill="none" stroke="var(--accent)" stroke-dasharray="1 8" stroke-width="5"/>
  <circle cx="180" cy="183" r="39" fill="var(--bg)" stroke="var(--accent)"/>
  <g stroke="var(--accent)" stroke-width="5" stroke-linecap="round"><path d="M180 155v56M152 183h56M160 163l40 40M160 203l40-40"/></g>
  <circle cx="180" cy="183" r="12" fill="var(--accent)"/><circle cx="180" cy="183" r="5" fill="var(--bg)"/>
  <path d="M180 65l9 9-9 9-9-9z" fill="var(--accent)"/>
  <g transform="translate(40 232) rotate(-14 28 28)"><rect width="56" height="56" rx="12" fill="var(--ink)"/><g fill="var(--bg)"><circle cx="15" cy="15" r="4"/><circle cx="41" cy="15" r="4"/><circle cx="28" cy="28" r="4"/><circle cx="15" cy="41" r="4"/><circle cx="41" cy="41" r="4"/></g></g>
  <g transform="translate(262 233) rotate(12 25 25)"><rect width="50" height="50" rx="12" fill="var(--accent)"/><circle cx="14" cy="14" r="4" fill="var(--bg)"/><circle cx="36" cy="36" r="4" fill="var(--bg)"/></g>
  <path d="M15 90h70M275 90h70" stroke="var(--alert)" stroke-opacity=".7"/>
</svg>`;
