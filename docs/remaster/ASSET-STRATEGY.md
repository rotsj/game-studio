# Asset production and delivery

The 28 production briefs define the subjects, counts, presentation technology and finished-game budgets. Produce each collection locally from its game’s content IDs. Four sample packs include editable recipes, runtime-format exports and phone-size proofs. The production tree sits outside the arcade build. [All 28 briefs](TECHNOLOGY-DECISIONS.md) · [Production standard](PRODUCTION-STANDARD.md) · [Production tools and samples](../../asset-production/)

## Build and inspect

Run these commands from the repository root with Python, Node, ImageMagick, FFmpeg and ffprobe available. The recipes read the arcade, Tideglass, Bramble Atlas, Countercurrent, Sunward City and Dreadkeep lockfile installations. On a fresh checkout, install the locked Node dependencies for those directories, the pinned Python dependency and the local Playwright engines once. Node must support direct TypeScript type stripping for the rule snapshots (the verified build used Node 26). Subsequent builds and checks run offline.

```sh
python3 -m venv .cache/remaster-venv
. .cache/remaster-venv/bin/activate
python3 -m pip install -r asset-production/requirements.txt
for project in arcade games/01-tideglass games/04-bramble-atlas games/05-countercurrent games/17-sunward-city games/20-dreadkeep; do
  npm ci --prefix "game-portfolio/$project"
done
game-portfolio/arcade/node_modules/.bin/playwright install chromium webkit

python3 asset-production/produce.py doctor
python3 asset-production/produce.py build
python3 asset-production/verify.py
node asset-production/tools/check-audio.cjs
```

For one title, append its slug to the build command, for example `python3 asset-production/produce.py build tideglass`. A successful build writes visual exports to `asset-production/<game>/exports/`, compressed sound to `audio/` where applicable, and inspection PNGs to `previews/`. Edit the pack’s `build.py` and files under `source/`. Bramble’s SVG masters are exports of its editable illustration recipes. Run `python3 asset-production/produce.py reproduce` to rebuild from an empty output tree and byte-compare the files on the same toolchain. The audio generator can retain editable-quality 48 kHz, 24-bit WAV renders with `python3 asset-production/tools/audio.py all --masters /tmp/arcade-masters`. Audio synthesis and arrangement remain editable in the recipe. [Build entry](../../asset-production/produce.py) · [Audio generator](../../asset-production/tools/audio.py)

Use `verify.py` to check the delivered pack against its manifest. After an intentional art change, inspect the new native-size proofs, then use `python3 asset-production/verify.py --write` to accept the resulting fingerprints. Each `sample.json` binds assets to rules, coordinates and events. Each `audio/cues.json` records master hashes, channels, cue duration, gain, voice limit and exclusive loop sample ranges. The manifest includes per-file bytes and hashes, texture dimensions, atlas and mesh counts, decode results, and each sample’s budget. [Manifest](../../asset-production/manifest.json) · [Verifier](../../asset-production/verify.py)

## Workstation capabilities

| Capability | Verified local route |
| --- | --- |
| Vector, raster and sprites | Python 3.15.3 and NumPy 2.5.5 author paths, marks and pixel data. Node 26.15.0 runs Sharp 0.35.5, libvips 8.18.7 and librsvg 2.63.2 from the arcade lockfile. Sharp renders PNG, WebP and AVIF and packs copied-edge atlas gutters. ImageMagick 7.1.2-37 decodes and converts images. Source SVGs remain editable. [Rasterizer](../../asset-production/image.cjs) · [Atlas packer](../../asset-production/tools/atlas.cjs) |
| 3D and offline baking | Python/NumPy lofts, triangulates and shades named meshes into indexed GLB 2.0. The software rasterizer reopens those exported buffers to bake the river plate and foil sprite. Three.js 0.187.0 independently loads both GLBs. Blender CLI and the Python packages Pillow, trimesh and SciPy were absent from the Python used for the build. [GLB writer](../../asset-production/tools/glb.py) · [River bake](../../asset-production/countercurrent/source/bake.py) · [Loader and alignment check](../../asset-production/countercurrent/validate.mjs) |
| Audio and composition | Seeded band-limited noise, damped resonances, timed attacks, formant-like partials and independently voiced pitched notes produce 24-bit PCM masters. FFmpeg 9.1 encodes local Ogg/Opus and ffprobe inspects streams. Headless Chromium and WebKit decode the exports into 48 kHz buffers with muted output. |
| Fonts and existing libraries | The installed Figtree variable TTF and Liberation Sans Regular TTF identify OFL 1.1 in their embedded license records. The samples ship zero font files. Proof labels use local UI/serif faces, so platform font metrics can change preview pixels. For each final named family, acquire its precise upstream file and complete license, check glyphs/reserved names and package the approved WOFF2 locally. Existing title assets retain their own notices, including Vellum Oath’s portrait atlas. [Portrait source record](../../game-portfolio/games/23-vellum-oath/ASSETS.md) |
| Generation services | All four samples rebuild from code and local tools. No model weights, media-library downloads, remote inference, recording hardware or paid API are production prerequisites. The optional host image generator was unused. |

For the titles whose briefs specify AAC, the local FFmpeg command below converts a retained WAV master. On this workstation the test cue decoded as mono AAC-LC at 48 kHz with the same 15,360 samples as its WAV. Check encoder delay and loop points on each eventual browser encode.

```sh
ffmpeg -i gear-click.wav -c:a aac -profile:a aac_low -b:a 144k -movflags +faststart gear-click.m4a
```

## Source methods for the portfolio

| Asset class | Production method and review gate |
| --- | --- |
| Authored illustrations and UI | Draw subject-specific paths, silhouette cuts and negative space. Layer controlled ink, grain, etched grooves, masks and edge highlights. Keep live labels out of the texture. Check a tiny fern, brass valve or numbered station mark on its actual field before expanding that title’s family. |
| Actors, machines and variants | Articulate distinct heads, garments, limbs and equipment around the game’s ground or socket pivot. Key the poses and frame timings explicitly. Reuse a rig only where the silhouettes genuinely match. Bake and test the atlas in source order. |
| Materials, modular scenery and 3D | Build the visible subject from cross-sections, facets, layered surface bands and seeded dressing. Place only decorative detail with a production seed. Bind obstacle, cell, port or gate locations to rule data. Share a camera and material convention between model and 2D bake. |
| Sound and music | Shape independent contact, body, air and tail layers. Author a title-specific motif, meter, instrumentation, rests and cadence. Render short cue variants and independent score/ambience stems locally. For a requested real sound such as a vowel or cloth-damped die, reproduce its formants, impulse train and decay, then judge the decoded output in context. |
| Third-party material | Original authored media is the default. For any supplied font, photo, sample or model, record the exact upstream version, hash, creator, complete redistribution terms, attribution and modifications. Include required notices in the offline package. Where a needed source has an incomplete record, use the title’s original recipe or leave that item open. |

Commercial references in the briefs guide lighting, composition and readability. Make the game’s own designs, markings, music and lettering. The representative packs contain original project material under the ownership convention in the game notices. No separate open-content grant is assigned by this phase. [Tideglass asset notice](../../game-portfolio/games/01-tideglass/ASSET-LICENSES.md)

## Gameplay-scale proofs

Each link opens an actual-size PNG. The evidence covers art registration and readability. The finished-game interaction, accessibility, offline-install and physical-device performance criteria still apply at integration. [Four compact proofs side by side](../../asset-production/samples-320.png)

| Sample | Native-size proofs | What the proof shows and where detail falls away |
| --- | --- | --- |
| Tideglass | [320](../../asset-production/tideglass/previews/320x568.png) · [390](../../asset-production/tideglass/previews/390x844.png) · [440](../../asset-production/tideglass/previews/440x956.png) | Two rule-suggested turns on campaign chart 51 expose five wet cells, a directional handwheel, paired letters, islands and unlit harbours. The luminous continuous bore reads against dashed dry glass. The smallest proof reduces glaze cracks to texture. Its 288 px six-column board has 45 px cell pitch, which leaves the brief’s 48 px interaction target for implementation to resolve. |
| Bramble Atlas | [320](../../asset-production/bramble-atlas/previews/bramble-atlas-320x568.png) · [390](../../asset-production/bramble-atlas/previews/bramble-atlas-390x844.png) · [440](../../asset-production/bramble-atlas/previews/bramble-atlas-440x956.png) · [Effect frames](../../asset-production/bramble-atlas/previews/effect-states.png) | Seed 392 reaches the Root Tyrant in Mosswood with Fern path, Briar cut and Moss tonic as the first three cards. Fronds, flowers and spore capsules remain distinct beside their family cuts. The compact guardian uses a 120 px stage behind a separate intent plaque. The play, impact and Bloom sheets have four frames each. |
| Countercurrent | [320](../../asset-production/countercurrent/previews/harbor-wake-320x568.png) · [390](../../asset-production/countercurrent/previews/harbor-wake-390x844.png) · [440](../../asset-production/countercurrent/previews/harbor-wake-440x956.png) | The 2048×4096 AVIF fallback bakes the first reach directly from the exported scene. Harbor Wake includes striped gate floats, a course rock, bank terraces, reeds and a Dart with a glazed cockpit and two lifting foils. The wake remains visible over the slower current marks. Both GLBs load independently. A drawing-command comparison tests the first gate edges and boat anchor against the Phase 2 Canvas renderer at each width with a 0.02 CSS px tolerance. [Renderer source from commit `16981b2`](../../asset-production/countercurrent/source/phase2-canvas-river.ts) |
| Dreadkeep | [320](../../asset-production/dreadkeep/previews/320x568.png) · [390](../../asset-production/dreadkeep/previews/390x844.png) · [440](../../asset-production/dreadkeep/previews/440x956.png) · [Actor frames](../../asset-production/dreadkeep/previews/actor-states.png) | The opening wave runs for 89 fixed steps after placing the Grinning Floor, Pendulum Scythe and Acid Gargoyle. Courier scarf and Squire cap distinguish the party on a repeated six-slot floor. Actors sometimes overlap at their actual positions. Fine stitching and trap details read better in the inspector. |

The audio set contains seven mono effects and two stereo loops. The 8 s crypt air spans samples [0, 384000) and the original four-bar, 75 BPM waltz spans [0, 460800). In both browser decoders the largest channel step across the wrap was 0.00142 and 0.00077 of full scale, respectively. All nine files decoded to the exact declared sample count. Physical-speaker mix, long-form score development and full-scene device timings remain integration work. [Browser decode check](../../asset-production/tools/check-audio.cjs)

## Delivery contract for each collection

1. **Identify the gameplay referent.** Keep asset ID, owning game, content ID, state, variant and coordinate origin together. For a fishing animal, attach species ID, region page, family silhouette, frames and hook-relative center. For a card, bind art by design ID and a moving hand element by instance. Unrecognized or missing mappings fail the content review. Retain the valid game state and accessible label during load.
2. **Hand off source and exports.** Editable source can be layered raster/vector art, a mesh recipe and GLB, or a multitrack score. Bundle only runtime exports in the scoped site. Record original dimensions, export scale, color space, trim rectangle, pivot, safe crop, alpha convention and panel borders. For atlases add padding/extruded edges and a frame map. Judge the shipped texture at 1× and 2× and inspect the smallest useful silhouette on the target screen.
3. **Map animation to state.** List the initiating input/observation, loop or one-shot, frame times, last pose, interrupted pose and reduced-motion equivalent. An author drawing a six-frame flip delivers an idle pose with the same pivot as the action. Pause freezes that pose, restore reconstructs from state, and reselect cannot replay a settlement. Test with animations interrupted midway.
4. **Map sound to the same event.** Separate UI touch, gameplay confirmation, warning, ambient and music routing. Provide variant keys, mono/stereo layout, start offset, loop samples, duration, nominal gain, simultaneous voice limit and intended ducking. Source at 48 kHz/24-bit where recording allows. Export short mono cues and stereo beds in the title’s named codec. Test decode, gesture unlock and exact loop seams in WebKit and Chromium. If a browser cannot decode an Ogg/Opus export, provide a verified local AAC-LC/M4A alternative and include its bytes in budget. Longer recordings should be finite local cues that work with full-file HTTP 200 responses.
5. **Preserve deployability.** Raster illustrations typically ship in WebP/AVIF with alpha as applicable, icons as clean local SVG, models as self-contained GLB with supplied local materials. A 2048² RGBA surface costs 16 MiB decoded even when the file is small. A full mip chain adds about a third. Split sheets by scene or biome, cap resident pages and release a prior scene. KTX2/Draco or other compressed paths require local, policy-compatible loaders proved under the real CSP. Ordinary GLB, PNG/WebP and baked lighting provide a working delivery path.
6. **Supply typography and identity assets.** Where a named installed/system face is sufficient, specify the family and local fallback and test the layout with both. For supplied fonts deliver a cleared WOFF2 subset with numerals, symbols and every used glyph, plus license and a compatible fallback. Use static live text while the file loads. Retain the game's name, manifest identity and complete 192/512 and Apple touch icon set. If the brief changes the art, deliver a readable original icon with appropriate maskable safe area and the same identifiers.
7. **Record rights at intake.** For imported material, retain the exact grant for adaptation, looping/cropping, offline web redistribution and any intended promotional use. Record performer/sample, underlying composition and master rights separately. Keep attribution and licenses available in the offline credits/notice files. For an OFL font retain its copyright and license. Verify reserved-name terms for modifications or format changes. For CC BY identify the creator, license and modifications. Record the source/terms even for CC0. Keep source recipes in the production tree and package only permitted exports in the public build. [SIL Open Font License](https://openfontlicense.org/open-font-license-official-text/) · [Creative Commons Attribution](https://creativecommons.org/licenses/by/4.0/)

For example, the Brine & Brass delivery entry for specimen 1 should identify Velvet Ray, the Gloam Shelf page, the ray pivot, swim loop and ledger crop. Its entry binds to the original ray trait and awards no new catch radius. Proof the silhouette at gameplay size alongside the numeric capture overlay and the saved specimen ID.

## Per-game ceilings

The budgets below are proposed caps for the finished product. “First play” counts cold transfer up to usable input, “installed” includes the complete finalized game tree, “resident” covers peak decoded imagery and render surfaces for one active game, and “files” includes code, audio, fonts, licenses, metadata and icons. Each brief defines the late-state interaction and frame or input budget that goes with its allocation. A budget leaves room for authored content. Exceeding it needs a measured trade-off such as splitting an inactive atlas, reducing concurrent decoding or revising a cap against the site total. No game should download another title’s pack.

| Game | Main reason for allocation | First play MiB | Installed MiB | Resident MiB | Files |
| --- | --- | ---: | ---: | ---: | ---: |
| [Tideglass](production/01-tideglass.md) | Port-registered glass and six harbor plates | 3 | 7 | 24 | 110 |
| [Kilnkeeper](production/02-kilnkeeper.md) | Glaze stages and kiln interiors | 5 | 11 | 32 | 145 |
| [Rookwake](production/03-rookwake.md) | Engraved watches and tide marks | 3.5 | 8 | 20 | 105 |
| [Bramble Atlas](production/04-bramble-atlas.md) | Guardian portraits and illustrated deck | 9 | 25 | 80 | 180 |
| [Countercurrent](production/05-countercurrent.md) | 3D river kits, foil and baked fallback | 12 | 32 | 96 | 170 |
| [Bellwether](production/06-bellwether.md) | Phase-aligned instrument sample banks | 4 | 10 | 18 | 100 |
| [Mothline](production/07-mothline.md) | Wings, lamp branches and garden planes | 10 | 28 | 72 | 165 |
| [Cairnfall](production/08-cairnfall.md) | Stone contours and alpine scenery | 11 | 26 | 74 | 155 |
| [The Ninth Seal](production/09-the-ninth-seal.md) | Readable dossier facsimiles | 12 | 35 | 90 | 190 |
| [Foldgarden](production/10-foldgarden.md) | Terrace GLBs and equivalent plan symbols | 16 | 42 | 96 | 210 |
| [Redline Descent](production/11-redline-descent.md) | Strata art, drones and projectile sheets | 8 | 14 | 36 | 180 |
| [Ashen Expedition](production/12-ashen-expedition.md) | Biome kits, enemies and fog | 10 | 18 | 44 | 220 |
| [Lucky Factory](production/13-lucky-factory.md) | Part illustrations and factory machine cycles | 9 | 15 | 30 | 160 |
| [Crown & Consequence](production/14-crown-and-consequence.md) | Court portraits, era variants and folios | 12 | 22 | 48 | 150 |
| [Corebound](production/15-corebound.md) | Ore fractures and physics-aligned cavern art | 11 | 19 | 40 | 190 |
| [Tint Tactics](production/16-tint-tactics.md) | Tile inlays and compact motion/voice kit | 4 | 7 | 16 | 90 |
| [Sunward City](production/17-sunward-city.md) | Building GLBs and parcel fallback views | 18 | 30 | 80 | 260 |
| [The Clockwork House](production/18-clockwork-house.md) | Room kits, keepers and lit plan view | 22 | 36 | 96 | 280 |
| [Wordweft](production/19-wordweft.md) | Six book treatments, letter kit and dictionary | 7 | 11 | 24 | 150 |
| [Dreadkeep](production/20-dreadkeep.md) | Keep floors, 36 tools and hero trait sheets | 20 | 34 | 72 | 240 |
| [Ricochet Radio](production/21-ricochet-radio.md) | Four receiver plates and relay Foley | 3 | 16 | 42 | 96 |
| [Brine & Brass](production/22-brine-and-brass.md) | 36 field-guide specimens and six habitat kits | 4 | 28 | 64 | 150 |
| [Vellum Oath](production/23-vellum-oath.md) | 72 school/clauses and eight house portraits | 3.5 | 24 | 52 | 145 |
| [Switchback Links](production/24-switchback-links.md) | Turf tiles, hazards, ball and clubhouse | 2.8 | 14 | 32 | 94 |
| [Velvet Vault](production/25-velvet-vault.md) | 48 treasure illustrations and die poses | 2.6 | 18 | 32 | 130 |
| [Ember Choir](production/26-ember-choir.md) | Voice silhouettes and six specialist mounts | 3 | 16 | 34 | 108 |
| [Junction Bloom](production/27-junction-bloom.md) | Scalable rail signs and six service posters | 2.2 | 10 | 22 | 84 |
| [Saffron Shift](production/28-saffron-shift.md) | 12 four-state dish sets and three appliances | 3 | 18 | 38 | 126 |

**Full-site envelope.** The 28 game scopes sum to **574 MiB and 4,383 files** at their ceilings. Reserve a further 4 MiB and 128 files for the existing library, errors, routing, headers and site metadata, giving a planning envelope of **578 MiB and 4,511 files**. This reserves 15,489 files beneath the current Workers Free limit. The current 9.66 MiB and 418 files are a Phase 1 baseline. The 578 MiB figure is a prospective static-site footprint. A single installed game takes its own row. Measure both complete site bytes and largest individual upload after final assembly including the last site manifest. [Measured baseline](AUDIT.md#cloudflare-constraints) · [Allocation measurement procedure](PRODUCTION-STANDARD.md#performance-and-delivery-measurements)

## Cloudflare, install and update

- Keep one Workers Static Assets site with the existing game-scoped manifests, update navigation and worker-first exception for Dreadkeep’s optional API. The Free plan allows 20,000 static files per version and 25 MiB per file. Use 8 MiB as a working export ceiling per file to limit decode/hash spikes. If a real scene needs more, measure it and stay within the host limit. Static requests are free. The optional API retains its own Worker/KV constraints. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [Static asset billing and range behavior](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · [Current routing](../../game-portfolio/arcade/wrangler.jsonc)
- Keep everything required to play beneath the game’s relative base, including fallback imagery, decoder code if approved, local fonts, tracks, late-game content and existing notices such as Wordweft’s ENABLE notice. Resolve URLs from built asset or document scope and test both standalone and integrated entry. Preserve the same-origin script/style/worker/media/font allowances. Capture zero blocked resources and zero dependencies on a CDN or backend during offline play. [Current headers](../../game-portfolio/games/01-tideglass/public/_headers) · [Integrated build](../../game-portfolio/tools/arcade-build.mjs)
- The scoped worker fetches and hashes its whole manifest on install and rechecks cached responses when serving. It currently fetches entries concurrently. A larger pack can exhaust memory or compete with first play, even if game code never decodes the late assets. Measure the overlap. If needed, introduce bounded install concurrency in a future implementation, including in the standalone finalizer path as applicable. Preserve integrity verification, complete-before-activation, the waiting update and cleanup limited to that game’s own prefix. [Scoped worker](../../game-portfolio/arcade/game-service-worker.js)
- All games share the origin’s storage quota. During update allow for at least old plus new scope bytes and additional transient space. For the 42 MiB Foldgarden allowance, two versions alone can account for 84 MiB before browser overhead. Use a storage estimate when available, handle failed writes/eviction and keep a valid previous installation usable. Declare offline-ready only after complete verified installation. Test cache corruption, interrupted downloads and two installed titles before accepting the larger packs. [Browser storage behavior](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) · [Scoped navigation and integrity tests](../../game-portfolio/tools/sw-navigation.test.mjs)

## Remaining production work

The four samples cover a working slice of the 28 briefs. Other content IDs, additional districts, portraits, steering poses, full scores, codec alternatives and final font subsets remain in their title inventories. When expanding a set, check the most easily confused pair at its smallest actual size. The full-game budgets in the allocation table include code and precache overhead. Sample measurements describe only these packs, with all their assets counted together. Record real transfer, peak memory, frame times and offline cache behavior after integration.
