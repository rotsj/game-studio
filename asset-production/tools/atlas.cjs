// Fixed cells with copied edge pixels. Each JSON item is one sprite in display order.
const fs = require("node:fs/promises");
const { sharp } = require("../image.cjs");

async function pack({
  frames,
  width,
  height,
  columns,
  padding = 2,
  out,
  index,
}) {
  if (
    ![width, height, columns, padding].every(Number.isSafeInteger) ||
    Math.min(width, height, columns) < 1 ||
    padding < 0 ||
    !frames.length
  )
    throw Error("Invalid atlas layout");
  const stepX = width + 2 * padding,
    stepY = height + 2 * padding;
  const rows = Math.ceil(frames.length / columns);
  const layers = [],
    map = {};
  for (const [i, frame] of frames.entries()) {
    if (Object.hasOwn(map, frame.id))
      throw Error("Duplicate frame " + frame.id);
    const src = sharp(frame.file);
    const meta = await src.metadata();
    if (meta.width !== width || meta.height !== height)
      throw Error("Wrong cell dimensions: " + frame.id);
    const left = (i % columns) * stepX,
      top = Math.floor(i / columns) * stepY;
    layers.push({
      input: await src
        .ensureAlpha()
        .extend({
          top: padding,
          bottom: padding,
          left: padding,
          right: padding,
          extendWith: "copy",
        })
        .png()
        .toBuffer(),
      left,
      top,
    });
    map[frame.id] = {
      rect: [left + padding, top + padding, width, height],
      pivot: frame.pivot,
      ms: frame.ms,
    };
  }
  await sharp({
    create: {
      width: columns * stepX,
      height: rows * stepY,
      channels: 4,
      background: "#00000000",
    },
  })
    .composite(layers)
    .webp({ lossless: true, effort: 5 })
    .toFile(out);
  await fs.writeFile(
    index,
    JSON.stringify(
      { image: require("node:path").basename(out), padding, frames: map },
      null,
      2,
    ) + "\n",
  );
}
(async () => {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  await pack(JSON.parse(Buffer.concat(chunks)));
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
