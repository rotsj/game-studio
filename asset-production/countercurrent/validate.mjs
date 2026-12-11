// Exercise the Phase 2 sample renderer's drawing commands at each proof size.
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { GLTFLoader } from "../../game-portfolio/games/17-sunward-city/node_modules/three/examples/jsm/loaders/GLTFLoader.js";
const require = createRequire(import.meta.url);
const base = new URL("./", import.meta.url);
const game = new URL("../../game-portfolio/games/05-countercurrent/", base);
const snapshot = JSON.parse(
  execFileSync(process.execPath, [
    fileURLToPath(new URL("source/race.mjs", base)),
  ]),
);
const { buildSync } = require(
  fileURLToPath(new URL("node_modules/esbuild", game)),
);
const reference = new URL("source/phase2-canvas-river.ts", base);
const out = buildSync({
  stdin: {
    contents: fs.readFileSync(reference, "utf8"),
    sourcefile: fileURLToPath(reference),
    resolveDir: fileURLToPath(new URL("src/", game)),
    loader: "ts",
  },
  bundle: true,
  format: "cjs",
  platform: "node",
  write: false,
});
const mod = { exports: {} };
new Function("module", "exports", out.outputFiles[0].text)(mod, mod.exports);
const { CanvasRiver } = mod.exports;
const models = {};
for (const name of ["harbor-wake-river-kit", "dart-foil"]) {
  const bytes = fs.readFileSync(new URL("exports/" + name + ".glb", base));
  const gltf = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    "",
  );
  let triangles = 0;
  gltf.scene.traverse((node) => {
    if (!node.isMesh) return;
    const g = node.geometry,
      p = g.getAttribute("position");
    assert.equal(g.getAttribute("normal").count, p.count);
    assert.equal(g.getAttribute("color").count, p.count);
    for (const i of g.index.array) assert.ok(i >= 0 && i < p.count);
    triangles += g.index.count / 3;
    g.computeBoundingBox();
    models[node.name] = g.boundingBox;
  });
  console.log(
    name,
    triangles,
    "triangles loaded with indexed normals and baked colors",
  );
}
for (const name of [
  "front-foil",
  "rear-foil",
  "cockpit-glass",
  "dart-hull",
  "deck-inlays-and-louvres",
  "course-rock-0",
  "reeds-port-0",
  "bank-port-0",
])
  assert.ok(models[name], name);
globalThis.devicePixelRatio = 1;
for (const [w, h] of [
  [280, 439],
  [390, 665],
  [440, 777],
]) {
  const ellipses = [],
    translations = [];
  const ctx = new Proxy(
    {
      createLinearGradient: () => ({ addColorStop() {} }),
      ellipse: (...point) => ellipses.push(point),
      translate: (...xy) => translations.push(xy),
    },
    { get: (target, key) => target[key] ?? (() => {}) },
  );
  globalThis.document = {
    createElement: () => ({
      dataset: {},
      style: {},
      setAttribute() {},
      getContext: () => ctx,
    }),
  };
  const view = new CanvasRiver(
    { append() {}, getBoundingClientRect: () => ({ width: w, height: h }) },
    snapshot.r,
  );
  // Canvas marks the active aperture with an ellipse of radius 1.3 * half width.
  ellipses.length = 0;
  view.draw(snapshot.r, { reducedMotion: true, clock: 0 });
  const gate = ellipses.find((e) => e[2] > 20 && e[3] > 8 && e[0] !== 0);
  assert.ok(gate, "Canvas first gate marker");
  const actual = [gate[0] - gate[2] / 1.3, gate[0] + gate[2] / 1.3];
  let max = 0;
  for (const [i, side] of ["port", "starboard"].entries()) {
    const b = models["gate-0-" + side],
      x = (b.min.x + b.max.x) / 2,
      z = (b.min.z + b.max.z) / 2;
    const gy = h * (0.79 - (z * 11 * (0.79 - 0.055)) / 112);
    max = Math.max(
      max,
      Math.abs(gy - gate[1]),
      Math.abs(w / 2 + x * w * (0.12 + (0.07 * gy) / h) - actual[i]),
    );
  }
  const boat = translations.at(-1);
  max = Math.max(
    max,
    Math.abs(boat[0] - (w / 2 + snapshot.r.x * w * (0.12 + 0.79 * 0.07))),
    Math.abs(boat[1] - 0.79 * h),
  );
  assert.ok(max < 0.02, "Anchor drift " + max + "px");
  console.log(
    w +
      " × " +
      h +
      " river field: max Canvas ↔ GLB first-gate/foil anchor error " +
      max.toFixed(5) +
      " CSS px",
  );
}
