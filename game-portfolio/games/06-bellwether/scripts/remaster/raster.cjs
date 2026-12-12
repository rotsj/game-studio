const sharp = require('sharp');
(async () => {
  let json = '';
  for await (const chunk of process.stdin) json += chunk;
  for (const { out, art, size } of JSON.parse(json)) {
    const im = sharp(Buffer.from(art), { density: 200 }).resize({ width: size });
    await (out.endsWith('.webp') ? im.webp({ quality: 90, alphaQuality: 100 }) : im.png()).toFile(
      out,
    );
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
