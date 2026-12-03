// Original vector artwork: a salt-worn lighthouse and its tidal waterworks.
export const icons = {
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

export function coastArt() {
  return `<svg class="coast-art" viewBox="0 0 400 386" aria-hidden="true">
  <defs>
    <linearGradient id="sea" x2="0" y2="1"><stop stop-color="#29564f"/><stop offset="1" stop-color="#143b35"/></linearGradient>
    <linearGradient id="stone" x2="1" y2=".4"><stop stop-color="#f0e2c1"/><stop offset=".65" stop-color="#cbb885"/><stop offset="1" stop-color="#937a51"/></linearGradient>
    <pattern id="chart-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#b6c8a9" stroke-opacity=".08"/></pattern>
    <clipPath id="arch"><path d="M40 350V164a160 160 0 0 1 320 0v186Z"/></clipPath>
  </defs>
  <g clip-path="url(#arch)"><path d="M40 350V164a160 160 0 0 1 320 0v186Z" fill="url(#sea)"/>
  <path d="M0 0h400v386H0z" fill="url(#chart-grid)"/>
  <circle cx="200" cy="155" r="130" fill="none" stroke="#c5b47c" stroke-opacity=".16"/>
  <circle cx="200" cy="155" r="98" fill="none" stroke="#c5b47c" stroke-opacity=".13" stroke-dasharray="3 7"/>
  <path class="beam" d="m224 92-223-56v115ZM224 92l190-56v115Z" fill="#ecdba0" opacity=".1"/>
  <path d="M40 202q52-29 102-8t94 1 125-15V350H40Z" fill="#326658" opacity=".5"/>
  <g fill="none" stroke="#94b8a1" stroke-opacity=".3"><path d="M42 216q44-19 85-4m124-8q44 2 103-12M45 228q43-18 83-6m140-6q47 0 86-12M49 246q37-10 66-6m163-5 80-19M44 279q40-19 78-9m163-12 70-18M50 302q34-14 68-7m142-16 95-18M70 326l52-10m129-15 80-20"/></g>
  <path d="m138 210 23-25 43-7 36 10 31 30-42 17-70-5-36-14Z" fill="#183a32" stroke="#9b9d70" stroke-width="1.5"/>
  <path d="m148 211 40-15 49 9 20 12-45 8Z" fill="#617b59"/><path d="m173 202 11-95h31l13 97-25 10Z" fill="url(#stone)"/>
  <path d="m184 107 7-5h22l2 5M178 157l43-13 3 19-49 14Z" fill="#a95036"/><path d="m181 128 36-10 2 18-40 12Z" fill="#a95036"/>
  <path d="M180 107h40v-7h-40z" fill="#20372d" stroke="#d7b979"/><path d="M185 100V80h30v20" fill="#162f2b" stroke="#cbb885" stroke-width="2"/><path d="M191 82v16m9-16v16m9-16v16" stroke="#d7b979"/><circle class="lamp" cx="200" cy="91" r="5" fill="#ffe5a0"/>
  <path d="m180 80 20-16 20 16Z" fill="#a95036" stroke="#d7b979"/><path d="M200 65V55" stroke="#d7b979" stroke-width="2"/><circle cx="200" cy="53" r="2" fill="#d7b979"/>
  <path d="M197 201v-14a7 7 0 0 1 14 0v18" fill="#15352c"/><path d="M197 155v-11h7v10M194 120v-9h7v7" fill="#173d35"/>
  <g fill="none" stroke-linecap="round"><path d="M203 216v25q0 12-12 12h-53q-13 0-13 13v32q0 14 14 14h111q14 0 14-14v-7" stroke="#102e28" stroke-width="15"/>
  <path d="M203 216v25q0 12-12 12h-53q-13 0-13 13v32q0 14 14 14h111q14 0 14-14v-7" stroke="#ab9564" stroke-width="10"/>
  <path class="art-flow" d="M203 216v25q0 12-12 12h-53q-13 0-13 13v32q0 14 14 14h111q14 0 14-14v-7" stroke="#82d6b3" stroke-width="4"/>
  </g><g fill="#173c32" stroke="#dfc485" stroke-width="2"><circle cx="125" cy="278" r="11"/><circle cx="203" cy="312" r="11"/><circle cx="264" cy="282" r="15"/></g>
  <path d="m120 273 10 10m0-10-10 10M198 312h10m-5-5v10" stroke="#dfc485" stroke-width="2"/><circle cx="264" cy="282" r="6" fill="#82d6b3"/>
  <path d="m70 167 8-5 8 5m15-19 7-4 7 4m175-7 7-4 7 4" fill="none" stroke="#d5d6b5" stroke-width="1.5"/>
  <path d="m295 224 10 7h18l10-7ZM313 222v-21l-14 21Z" fill="#d9c997"/><path d="M314 204v19" stroke="#173c32"/>
  </g><path d="M40 350V164a160 160 0 0 1 320 0v186" fill="none" stroke="#9d9667" stroke-width="1"/><path d="M32 333V164a168 168 0 0 1 336 0v169" fill="none" stroke="#9d9667" stroke-opacity=".3"/>
  <path d="M22 350h356M182 363h36" stroke="#a6986b"/><text x="200" y="382" text-anchor="middle" fill="#a9b79e" font-family="Georgia,serif" font-size="12" letter-spacing="3">EST. AT THE EDGE OF THE SEA</text>
  </svg>`;
}
