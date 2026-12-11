import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
const out = 'public/geology/';
const paths = {
  drill:
    'M39 22h18l7 10-5 5-6-4-1 5 7 4-2 6-7-4-1 5 6 4-4 8-7 11-2-15-9-6 2-6 7 4 1-5-7-4 2-6 6 4 1-5-7-4z',
  prism: 'M48 20 74 61 48 73 22 61z M48 20l-4 37 30 4 M44 57l4 16-26-12z',
  scatter: 'M27 29h10v22H27z M43 22h10v29H43z M59 29h10v22H59z M22 55h52l-6 13H29z',
  bore: 'M22 30h52L48 74z M28 35l23 13-15 4 14 10 M51 30l14 9-7 4',
  magnet: 'M22 28h13v23a13 13 0 0 0 26 0V28h13v23a26 26 0 0 1-52 0z M22 39h13 M61 39h13',
  phase: 'M48 18 70 29v23q-4 15-22 24-19-9-22-24V29z M35 53l10-17v13h10l-11 16V52z',
  echo: 'M25 42h10l14-13v39L35 55H25z M55 38q12 10 0 21 M61 31q22 17 0 36 M68 24q28 25 0 49',
  fuse: 'M23 27h13v13H23z M60 27h13v13H60z M41 60h14v13H41z M29 40v9h37v-9 M48 49v11',
  tether:
    'M28 34h40v15H28z M22 28v29 M74 28v29 M33 46l6-10m4 10 6-10m4 10 6-10 M49 50v12q3 14 14 5v-8',
  rime: 'M48 19v55 M24 33l49 29 M23 62l50-29 M40 24l8 9 8-9 M40 70l8-10 8 10 M23 42l13-2-3-12 M64 70l-3-13 13-2 M23 53l13 2-3 13 M65 26l-3 13 12 2',
  recycler:
    'M36 28q14-12 27 3l7 10-14 3 3-7q-6-8-15-5z M70 49q5 19-12 24H46l4-13 4 5q10-2 10-11z M37 69Q18 61 24 46l6-11 10 11-7 1q-3 10 7 15z',
  comet: 'M69 22 44 31l-13 7 14-1-18 17a13 13 0 1 0 22 13l7-21-9 10z',
  overdrive: 'M31 25h12v31l-6 12-6-12z M52 25h12v31l-6 12-6-12z M27 31h20m1 0h20',
};
const gradient =
  '<defs><linearGradient id="frame" x2=".8" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#b6c8c0"/><stop offset=".25" stop-color="#526d74"/><stop offset=".56" stop-color="#293b46"/><stop offset=".92" stop-color="#71838a"/><stop offset="1" stop-color="#25323e"/></linearGradient><radialGradient id="well"><stop stop-color="#3d5962"/><stop offset="1" stop-color="#17212b"/></radialGradient></defs>';
const oct = 'M21 5h54l17 17v52L75 91H21L4 74V22z';
const plate = (id, p) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">${gradient}<path d="${oct}" fill="url(#frame)" stroke="#0c141e" stroke-width="3"/><path d="M24 13h48l12 12v45L70 83H25L12 70V25z" fill="url(#well)" stroke="#182a33" stroke-width="3"/><path d="${p}" fill="${id === 'drill' ? '#bad0c6' : 'none'}" stroke="#101c29" stroke-width="6" stroke-linejoin="round"/><path d="${p}" fill="${id === 'drill' ? '#bad0c6' : 'none'}" stroke="${id === 'overdrive' ? '#ffba7d' : '#d6e5d8'}" stroke-width="2.8" stroke-linejoin="round"/><g fill="#c1c6b7"><circle cx="18" cy="21" r="1.7"/><circle cx="78" cy="73" r="1.7"/></g><path d="M29 79h18m4 0h7" stroke="#8eb8bc"/></svg>`;
const plates = [];
for (const [id, p] of Object.entries(paths)) {
  const svg = plate(id, p);
  await writeFile(out + id + '.svg', svg);
  plates.push({
    input: await sharp(Buffer.from(svg)).png().toBuffer(),
    left: plates.length * 96,
    top: 0,
  });
}
await sharp({
  create: {
    width: plates.length * 96,
    height: 96,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite(plates)
  .webp({ quality: 92 })
  .toFile(out + 'gear.webp');
const rig = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 96 96">${gradient}<path d="M32 84 19 75l4-12 7-5 1-28h7l3-14 7-12 8 12 2 14h7l1 28 8 5 3 13-13 8z" fill="url(#frame)" stroke="#0b1621" stroke-width="2"/><path d="m43 35 1-17 4-9 5 9 1 17z" fill="#dbe5d8"/><path d="m44 19 7 3m-8 2 9 3m-9 2 10 3" stroke="#54696b" stroke-width="2"/><path d="M36 36h23l2 28H34z" fill="#172b3a"/><path d="M38 40h18m-18 4h18m-18 4h18m-18 4h18" stroke="#90b1b1" stroke-width="2"/><path d="M28 72h40l-4 7H32z" fill="#7fa0a4"/><circle cx="48" cy="64" r="10" stroke="#0c1925" stroke-width="3" fill="#72cef6"/><circle cx="45" cy="61" r="4" fill="#eaffef"/></svg>`;
await writeFile(out + 'launcher.svg', rig);
await sharp(Buffer.from(rig))
  .webp({ quality: 94 })
  .toFile(out + 'launcher.webp');
const ball = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 96 96">${gradient}<circle cx="48" cy="48" r="46" fill="url(#frame)" stroke="#172733" stroke-width="3"/><circle cx="48" cy="48" r="35" fill="url(#well)" stroke="#ccdfda" stroke-width="4"/><path d="m48 16 24 22-4 26-21 17-22-22 5-26z" fill="#70c8e5"/><path d="m48 16 4 31-22-14z" fill="#e0fcf8"/><path d="m52 47 20-9-4 26-21 17z" fill="#3693ae"/><path d="M52 47 25 59l5-26z" fill="#acede8"/></svg>`;
await sharp(Buffer.from(ball))
  .webp({ quality: 94 })
  .toFile(out + 'probe.webp');
const sightIds = Object.keys(paths);
const sights = sightIds.map((id, i) => {
  const shape = paths[id];
  return `<g id="${id}" transform="translate(${i * 64})"><path d="M7 23v-9h10m30 0h10v9M7 41v9h10m30 0h10v-9" fill="none" stroke="#dcfff6" stroke-width="3"/><g transform="translate(14 14) scale(.38)"><path d="${shape}" fill="none" stroke="#192e36" stroke-width="9"/><path d="${shape}" fill="none" stroke="#dcfff6" stroke-width="4"/></g></g>`;
});
const marks = `<svg xmlns="http://www.w3.org/2000/svg" width="${sightIds.length * 64}" height="64">${sights.join('')}</svg>`;
await writeFile(out + 'trajectory.svg', marks);
// A velocity-aligned wake ends at the instrument nose on the right of each cell.
const exhaust = (x, color, bright) =>
  `<g transform="translate(${x})"><path d="M0 32q48 1 98-13l30 7v12l-22 8Q55 34 0 32" fill="${color}" opacity=".28"/><path d="M18 32q57 1 88-5l22 4-24 6z" fill="${bright}" opacity=".75"/><path d="M48 30l51-7 12 3-10 2zM69 38l29 2 14-1-12 4z" fill="${color}" opacity=".62"/></g>`;
const wakes = `<svg xmlns="http://www.w3.org/2000/svg" width="384" height="64">${exhaust(0, '#3796b8', '#b5e7ee')}${exhaust(128, '#f08044', '#ffe8b5')}<g transform="translate(256)" fill="none" stroke-linecap="round"><path d="M36 58q15-9 5-18t5-16M64 60q-10-12 2-23t-2-26M85 51q9-9 3-16t4-18" stroke="#ffd28c" opacity=".58" stroke-width="2"/><path d="M52 48q8-11 0-17t5-16M78 40q-6-8 0-18" stroke="#d25e3d" opacity=".68" stroke-width="3"/></g></svg>`;
await sharp(Buffer.from(wakes))
  .webp({ quality: 94 })
  .toFile(out + 'wakes.webp');
const chips =
  '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="64" viewBox="0 0 256 64"><path d="m4 39 15-32 31 8-9 35-20 8z" fill="#73939a"/><path d="M19 7l12 29 19-21z" fill="#cad2c3"/><path d="m31 36 10 14-20 8z" fill="#405565"/><path d="m71 51 9-36 25-8 9 28-23 23z" fill="#b9e8e4"/><path d="m80 15 11 43 7-33 7-18z" fill="#66b6c9"/><path d="m134 20 29-8 12 19-17 25-19-14z" fill="#db975a"/><path d="m134 20 29-8-8 23z" fill="#ffe1a0"/><path d="M199 37q12-25 31-17 22 5 17 22-26 13-48-5z" fill="#ae9a88" opacity=".6"/></svg>';
await sharp(Buffer.from(chips))
  .webp({ quality: 92 })
  .toFile(out + 'shards.webp');
for (const [name, stroke] of [
  ['instrument-frame', '#71878d'],
  ['instrument-frame-high', '#fff1e8'],
]) {
  const frame = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><path d="M1 12 12 1h24l11 11v24L36 47H12L1 36z" fill="none" stroke="${stroke}" stroke-width="2"/><path d="M5 16v-3l8-8h5m12 0h5l8 8v5M5 30v5l8 8h5m12 0h5l8-8v-5" fill="none" stroke="${stroke}" stroke-width="1"/></svg>`;
  await writeFile(out + name + '.svg', frame);
}
