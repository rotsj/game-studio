// Feed a JSON array on stdin. The arcade lockfile supplies Sharp and its SVG renderer.
const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("../game-portfolio/arcade/node_modules/sharp");

async function writeImage({ svg, width, height, out }) {
  await fs.mkdir(path.dirname(out), { recursive: true });
  // Set intrinsic pixels before parsing. Resizing a small rendered SVG magnifies
  // its source pixels and loses registration on fine highlights.
  const input = svg.replace(/<svg\b([^>]*)>/, (_, attributes) => {
    const clean = attributes.replace(/\s(?:width|height)="[^"]*"/g, "");
    return `<svg${clean} width="${width}" height="${height}">`;
  });
  const image = sharp(Buffer.from(input), { limitInputPixels: 32e6 });
  if (out.endsWith(".webp"))
    await image.webp({ quality: 90, alphaQuality: 100, effort: 5 }).toFile(out);
  else if (out.endsWith(".avif"))
    await image
      .avif({ quality: 68, effort: 5, chromaSubsampling: "4:4:4" })
      .toFile(out);
  else if (out.endsWith(".png"))
    await image.png({ compressionLevel: 9 }).toFile(out);
  else throw new Error("Expected PNG, WebP or AVIF destination: " + out);
}

if (require.main === module)
  (async () => {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    for (const job of JSON.parse(Buffer.concat(chunks))) await writeImage(job);
  })().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });

module.exports = { sharp, writeImage };
