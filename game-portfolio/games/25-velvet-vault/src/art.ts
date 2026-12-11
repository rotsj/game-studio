export const glyph = (name: string, cls = '') => {
  const paths: Record<string, string> = {
    pairs: 'M3 5h10v10H3zM11 9h10v10H11zM7 9h1m7 5h1',
    ascending: 'M2 18h5v-4h5v-4h5V6h5',
    even: 'M2 8h5m-5 6h5m3-6h5m-5 6h5m3-6h4m-4 6h4',
    low: 'M5 5v13l-3-3m3 3 3-3M16 5v13l-3-3m3 3 3-3',
    high: 'M5 19V6L2 9m3-3 3 3m8 10V6l-3 3m3-3 3 3',
    sum: 'M4 12h7m-3.5-3.5v7M15 10h6m-6 4h6',
    lock: 'M8 11V8a4 4 0 0 1 8 0v3M6 11h12v10H6zM12 15v3',
    unlock: 'M8 11V8a4 4 0 0 1 8-1M6 11h12v10H6zM12 15v3',
    roll: 'M5 8a8 8 0 0 1 14 0M19 3v5h-5M19 16a8 8 0 0 1-14 0M5 21v-5h5',
    pause: 'M8 5v14M16 5v14',
    settings: 'M4 7h16M4 17h16M9 4v6M15 14v6',
    arrow: 'M4 12h16M14 6l6 6-6 6',
    check: 'M5 12l5 5L20 6',
    diamond: 'M12 3l9 9-9 9-9-9zM3 12h18M12 3l-4 9 4 9 4-9z',
    velvetGlove:
      'M7 21l-3-7q0-3 3-1V6q2-3 3 0V4q2-3 3 0v2q2-3 3 0v3q3-2 3 1v6l-3 5z',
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
export const hand = `<svg class="ghost-hand" viewBox="0 0 48 64" aria-hidden="true"><path d="M16 34V10q0-7 6-7t6 7v17q5-6 9 1 7-2 8 5v13L33 60H20L5 44q-5-7 1-10 4-2 10 5" fill="var(--ink)" stroke="var(--bg)" stroke-width="2"/><path d="M22 11v17" fill="none" stroke="var(--accent)" stroke-width="2"/></svg>`;
