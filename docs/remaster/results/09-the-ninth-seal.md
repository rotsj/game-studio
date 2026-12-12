# The Ninth Seal

The bureau now opens onto an illustrated correspondence archive. Each of the twelve dossiers has its own cover and six accessioned exhibits, with an authored transcript beside each plate. On a wide desk the two pinned records sit side by side. On a phone, the two exhibit IDs stay in the switcher while the investigator reads one transcript and works the conclusion ledger.

[Before, 390 × 844](09-the-ninth-seal/before-390.webp) · [After, 390 × 844](09-the-ninth-seal/after-390.webp) · [Uninterrupted investigation](09-the-ninth-seal/investigation.webm)

## Implementation

- Vue, DOM and SVG remain the presentation stack. The original cases, replay journal, random ordering, save schema, score checkpoints and Nullbound action handlers are unchanged. A validated companion storage entry remembers the two pins, active transcript, selected conclusion and section. Older saves reopen their most recently examined records.
- An unopened exhibit gives a pointer-down slot preview. Release opens the plate and focuses its transcript. Cancellation leaves the investigation untouched. Only an inspected pair can expose its authored relationship. Without both required records, the ledger names the missing exhibit IDs and withholds all three answer choices.
- The magnifier opens a keyboard-trapped inspection dialog. Escape returns focus to its exhibit. Arrow, Home and End keys navigate both sets of tabs. The reading room saves large print, reduced motion and separate ambience and Foley switches. Motion includes the 180 ms opening page, 160 ms thread, 180 ms stamp and 220 ms wager. Reduced motion keeps the labels and pin outlines.
- Three 75-second arrangements combine rain, clock ticks and room air. Two low harmonics enter the Compare and Seal sections. Paper, pin, relationship, locked conclusion, bank, wager, correct seal, false theory, loss, closure and unlock have local cues. Four simultaneous Foley voices share a ducked room bus. A successful wager, broken integrity or banked stake also has visible feedback.

## Original edition

| Collection | Delivered |
| --- | --- |
| Evidence | 72 original 1200 × 1600 WebP plates, indexed to the source case and exhibit IDs, and a 72-cell thumbnail sheet |
| Dossiers and seals | 12 original engraved 720 × 720 covers and a 36-impression seal sheet |
| Desk | 2048 × 1365 wood base, four stationary light/shadow layers baked onto tobacco folder board, local SVG controls and live-text thread captions |
| Type | Courier Prime, EB Garamond regular and italic, and Source Sans 3. Four local WOFF2 subsets accompany their OFL notices. |
| Sound | 18 mono Foley and settlement cues plus three continuous 75-second Opus arrangements, all synthesized at 48 kHz |

[Complete illustrated exhibit register](09-the-ninth-seal/register.webp)

The recipes record the plate subjects, case bindings, date, orientation, paper treatment, sound parameters, random seeds and per-file hashes. The game loads full-size images only for the open exhibits. The complete media collection installs into the versioned game cache. [Asset sources and rights](../../../game-portfolio/games/09-the-ninth-seal/ASSET-LICENSES.md)

## Browser review

| Viewport | Original binder | Remastered bureau |
| --- | --- | --- |
| 320 × 568 | [Before](09-the-ninth-seal/before-320.webp) | [After](09-the-ninth-seal/after-320.webp) |
| 390 × 844 | [Before](09-the-ninth-seal/before-390.webp) | [After](09-the-ninth-seal/after-390.webp) |
| 440 × 956 | [Before](09-the-ninth-seal/before-440.webp) | [After](09-the-ninth-seal/after-440.webp) |
| 1280 × 720 | [Before](09-the-ninth-seal/before-1280.webp) | [After](09-the-ninth-seal/after-1280.webp) |
| 1440 × 900 | [Before](09-the-ninth-seal/before-1440.webp) | [After](09-the-ninth-seal/after-1440.webp) |

The first integrated review showed a nearly hidden transcript at 320 pixels and miniaturized plates on the wide comparison desk. The first refinement rearranged short-screen answers into a row and filled the desktop plate mats. The next review exposed a competing column rule on the selected desktop plate and a clipped relationship caption. The second refinement gave the plates independent caption areas, kept the relationship below the scrollable transcript, and underlined shared manuscript terms. A final uninterrupted playthrough exposed a dark-on-dark pause heading and guide pulse. Both received stable high-contrast ink. [First integration](09-the-ninth-seal/integrated-320.webp) · [Intermediate desk](09-the-ninth-seal/pass1-1280.webp) · [Opening dossier](09-the-ninth-seal/first-dossier.webp) · [Pause](09-the-ninth-seal/pause.webp)

The clip opens Shaw's diary, pauses and resumes, establishes the ink relationship, submits the author, banks the stake, then wagers incorrectly and exhausts integrity. The late-state capture begins from a valid last-dossier checkpoint and plays through its final closure. [Final dossier](09-the-ninth-seal/afterword.webp) · [Contradiction](09-the-ninth-seal/contradiction.webp) · [Campaign closure](09-the-ninth-seal/campaign-sealed.webp)

## Verification and limits

Strict unused-symbol lint, TypeScript, all 34 unit/determinism checks and the production build passed. Twelve new reference checks remove each required exhibit in turn and check the locked gate, ordinary and wagered integrity costs, doubled rewards and bank result across all 36 conclusions. No simulation or authored case source changed.

All 16 distinct browser scenarios passed in both Chromium and Linux WPE WebKit across the suite and focused reruns. They cover the entire campaign, pointer cancellation, repeated opening, failure and retry, pause/resume, keyboard inspection, large print, restored comparison, update waiting and cache repair. The long WebKit campaign used a larger test timeout for its 200-plus touch actions. A waiting-update check was repeated against a stable production directory. The reduced-motion run verified the actual computed animation state.

The shared arcade finalizer produced the real game route and installed identity. The subpath fixture applied the game's CSP and MIME types, installed the 127-entry scoped cache, migrated a v4 archive offline, opened each of twelve unlocked dossiers, decoded a 1200 × 1600 record from each and decoded all 21 Ogg files offline in both engines. Both retained the exact authored transcript and eligible answers. No shared source or hosting changes were required.

| Measurement | Chromium | WebKit |
| --- | ---: | ---: |
| Cold response-body bytes through first usable menu control | 1,629,992 | 1,464,890 |
| Cold response-body bytes through opening Shaw's diary | 9,288,919 | 8,633,435 |
| Cold response-body bytes through offline verification | 9,290,532 | 8,653,539 |
| 440 × 956 opening, median / p95 frame interval | 16.7 / 33.4 ms | 17 / 39 ms |
| Failed dossier activation to first retry frame | 32.6 ms | 220 ms |

Cold measurements include worker traffic on the uncompressed local HTTP fixture. The standalone distribution occupies 8,266,313 bytes (7.88 MiB) across 127 files. The 12 MiB launch, 35 MiB installed and 190-file allocations were met. Two open plates, the current cover, folder lighting, full wood base, seals, thumbnail sheet, one decoded room and all Foley total 55.74 MiB of image and PCM allocations at 48 kHz. The browser manages its other surfaces and caches. [Measured sizes, frame samples and cue durations](09-the-ninth-seal/measurements.json)

The 22 ms p95 target remains open on this shared Linux host. The last-dossier Chromium comparison also measured 33.3 ms at p95 across 150 frames at 1440 × 900. Baking the stationary lighting and impression sheet, retaining the current room buffer and keeping the binder mounted across a retry brought the WebKit retry under its 300 ms acceptance threshold. Phone compositions prioritize readable transcripts and reachable answers with independent scrolling. At the smallest size the index exposes its active row and the two-ID switcher.

Physical iPhone and Android installation, long-session frame pacing, peak resident/GPU memory, assistive-technology listening, enlarged OS text, speaker/headphone balance, acoustic latency and unassisted first-player comprehension remain unverified. Automated play remained muted.
