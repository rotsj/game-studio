// Compile the game's extensionless TypeScript imports in memory with its locked esbuild.
const path = require("node:path");
const root = path.resolve(
  __dirname,
  "../../../game-portfolio/games/20-dreadkeep",
);
const esbuild = require(path.join(root, "node_modules/esbuild"));
const result = esbuild.buildSync({
  entryPoints: [path.join(root, "src/rules.ts")],
  bundle: true,
  platform: "node",
  format: "cjs",
  write: false,
  logLevel: "silent",
});
const rules = { exports: {} };
new Function("module", "exports", result.outputFiles[0].text)(
  rules,
  rules.exports,
);
const { createRun, freshCareer, place, release, step } = rules.exports;
const run = createRun(freshCareer());
for (const [id, floor, x] of [
  ["teeth", 0, 4],
  ["scythe", 1, 3],
  ["acid", 2, 1],
]) {
  if (!place(run, id, floor, x))
    throw Error("Sample placement rejected: " + id);
}
release(run);
for (let i = 0; i < 89; i++) step(run, 0.1);
console.log(JSON.stringify(run));
