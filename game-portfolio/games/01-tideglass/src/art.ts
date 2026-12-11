// Original vector artwork: a salt-worn lighthouse and its tidal waterworks.
export const icons = {
  map: '<path d="m2 6 6-3 8 3 6-3v15l-6 3-8-3-6 3ZM8 3v15M16 6v15"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.5"/>',
  port: '<path d="M4 20v-6a8 8 0 0 1 8-8h6m-4-4 4 4-4 4M2 19h5"/>',
  tide: '<path d="M2 16q5-6 10 0t10 0M2 21q5-6 10 0t10 0M5 10a7 7 0 0 1 14 0m-14 0h14"/>',
  island: '<path d="m12 2 10 10-10 10L2 12Z"/><circle cx="12" cy="12" r="3"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  settings:
    '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
  back: '<path d="m14 5-7 7 7 7M7 12h14"/>',
  retry: '<path d="M5 8a8 8 0 1 1-1 7M5 3v6h6"/>',
  sound: '<path d="m4 10 4 0 5-5v14l-5-5H4zM17 8q5 4 0 8"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
  lock: '<rect x="6" y="10" width="12" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  lighthouse: '<path d="m8 20 2-12h4l2 12M6 20h12M9 8V4h6v4zM7 4h10M10 1h4M3 6h3M18 6h3"/>',
  wave: '<path d="M2 9q5-6 10 0t10 0M2 16q5-6 10 0t10 0"/>',
};
export const icon = (name: keyof typeof icons, cls = '') =>
  `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
