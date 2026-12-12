#!/usr/bin/env node
/* Verify local cue manifests through the browser decoders used by the arcade. */
const fs = require("fs");
const path = require("path");
const {
  chromium,
  webkit,
} = require("../../game-portfolio/arcade/node_modules/playwright");

const root = path.resolve(__dirname, "..");
const packs = ["tideglass", "bramble-atlas", "dreadkeep"];

function loadCues() {
  const cues = [];
  for (const pack of packs) {
    const audioDir = path.join(root, pack, "audio");
    const manifestPath = path.join(audioDir, "cues.json");
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    for (const [file, expected] of Object.entries(manifest)) {
      const absolute = path.join(audioDir, file);
      if (!fs.existsSync(absolute))
        throw new Error(`${pack}/${file}: missing audio file`);
      cues.push({
        pack,
        file,
        expected,
        bytes: fs.readFileSync(absolute).toString("base64"),
      });
    }
  }
  return cues;
}

async function checkEngine(name, browserType, cues) {
  const browser = await browserType.launch({
    headless: true,
    // Both engines use zero-gain offline contexts. Only Chromium accepts this flag.
    args: browserType === chromium ? ["--mute-audio"] : [],
  });
  try {
    const page = await browser.newPage();
    const result = await page.evaluate(
      async ({ cues }) => {
        const decode = async ({ pack, file, expected, bytes }) => {
          const encoded = Uint8Array.from(atob(bytes), (c) =>
            c.charCodeAt(0),
          ).buffer;
          const offline = new OfflineAudioContext(
            expected.channels,
            Math.max(1, expected.samples),
            48000,
          );
          const decoded = await offline.decodeAudioData(encoded);
          let finite = true;
          let peak = 0;
          for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
            const data = decoded.getChannelData(channel);
            for (let index = 0; index < data.length; index++) {
              if (!Number.isFinite(data[index])) finite = false;
              peak = Math.max(peak, Math.abs(data[index]));
            }
          }
          let seamDelta = null;
          if (expected.loopSamples) {
            const [start, end] = expected.loopSamples;
            if (!(
              Number.isInteger(start) &&
              Number.isInteger(end) &&
              start >= 0 &&
              start < end &&
              end <= decoded.length
            ))
              throw Error("Invalid loop sample range");
            seamDelta = 0;
            for (
              let channel = 0;
              channel < decoded.numberOfChannels;
              channel++
            ) {
              const data = decoded.getChannelData(channel);
              seamDelta = Math.max(
                seamDelta,
                Math.abs(data[start] - data[end - 1]),
              );
            }
          }
          const muted = new OfflineAudioContext(
            decoded.numberOfChannels,
            decoded.length,
            48000,
          );
          const source = muted.createBufferSource();
          source.buffer = decoded;
          const gain = muted.createGain();
          gain.gain.value = 0;
          source.connect(gain).connect(muted.destination);
          source.start();
          const rendered = await muted.startRendering();
          let outputPeak = 0;
          for (
            let channel = 0;
            channel < rendered.numberOfChannels;
            channel++
          ) {
            for (const sample of rendered.getChannelData(channel))
              outputPeak = Math.max(outputPeak, Math.abs(sample));
          }
          return {
            pack,
            file,
            actual: {
              channels: decoded.numberOfChannels,
              samples: decoded.length,
              rate: decoded.sampleRate,
              durationSeconds: decoded.duration,
              finite,
              peak,
              seamDelta,
              mutedOutputPeak: outputPeak,
            },
            expected,
          };
        };
        const outcomes = [];
        for (const cue of cues) {
          try {
            outcomes.push({ ok: true, ...(await decode(cue)) });
          } catch (error) {
            outcomes.push({
              ok: false,
              pack: cue.pack,
              file: cue.file,
              error: String(error),
            });
          }
        }
        return outcomes;
      },
      { cues },
    );
    const failures = [];
    for (const item of result) {
      if (!item.ok) {
        failures.push(`${item.pack}/${item.file}: decode error ${item.error}`);
        continue;
      }
      const { actual, expected } = item;
      const durationError = Math.abs(
        actual.durationSeconds - expected.durationSeconds,
      );
      const mismatch =
        actual.channels !== expected.channels ||
        actual.samples !== expected.samples ||
        actual.rate !== expected.rate ||
        durationError > 0.5 / expected.rate ||
        !actual.finite ||
        actual.peak <= 0 ||
        actual.seamDelta > 0.015 ||
        actual.mutedOutputPeak !== 0;
      const suffix =
        actual.seamDelta === null
          ? ""
          : ` seamMaxDelta=${actual.seamDelta.toExponential(3)}`;
      console.log(
        `${name} ${item.pack}/${item.file} channels=${actual.channels} samples=${actual.samples} duration=${actual.durationSeconds.toFixed(6)} peak=${actual.peak.toExponential(3)} mutedOutput=${actual.mutedOutputPeak}${suffix}`,
      );
      if (mismatch)
        failures.push(
          `${item.pack}/${item.file}: expected ${expected.channels}ch/${expected.samples} samples/${expected.rate}Hz/${expected.durationSeconds}s, got ${actual.channels}ch/${actual.samples} samples/${actual.rate}Hz/${actual.durationSeconds}s finite=${actual.finite} mutedOutput=${actual.mutedOutputPeak}`,
        );
    }
    if (failures.length)
      throw new Error(`${name} failures\n${failures.join("\n")}`);
  } finally {
    await browser.close();
  }
}

(async () => {
  const cues = loadCues();
  await checkEngine("chromium", chromium, cues);
  await checkEngine("webkit", webkit, cues);
  console.log(
    `audio decode verification passed in Chromium and WebKit for ${cues.length} cues`,
  );
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
