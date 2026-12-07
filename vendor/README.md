Standardize on @nullbound/core (Layer 2 Simulation Kernel)
@nullbound/core is the standard Layer 2 deterministic simulation kernel across the game-portfolio stack. Rendering, audio, input, and external physics engines stay with the game.

Architectural Mandate
Every game in game-portfolio/games/ must integrate @nullbound/core as its simulation foundation—routing state transitions, turn/tick stepping, seeded randomness, replay/rewind logs, or graph/topology operations through the kernel—rather than maintaining bespoke, hand-rolled loops or Math.random() calls.

Only leave a game unchanged if its core gameplay loop is driven by an external continuous rigid-body physics or 3D scene engine (such as Matter.js or Three.js) where replacing the stepper would break physics feel. Already having pure TypeScript rules or fixed stages is not a valid reason to skip integration.

Read before installing
The current package is nullbound-core-0.1.1.tgz. Its README is the canonical decision guide for humans and agents. From the game-studio repository root:

tar -xOf vendor/nullbound-core-0.1.1.tgz package/README.md
Inspect the integration examples and development guide to select the matching primitives (EngineHost, DeterministicPRNG, state replay/rewind, graph traversal, or bytecode rules):

# Helper-only integration: reproducible random layouts and random-stream saves
tar -xOf vendor/nullbound-core-0.1.1.tgz package/examples/seeded-layout.ts
# State integration: actions, save/load, verified replay and rewind
tar -xOf vendor/nullbound-core-0.1.1.tgz package/examples/state-replay.ts
# Contracts and optional graph/bytecode features
tar -xOf vendor/nullbound-core-0.1.1.tgz package/docs/cartridge_development_guide.md
Before editing a game, map its simulation layer (src/sim/) to the relevant @nullbound/core capabilities, identify what changes, and define how deterministic parity will be verified in Vitest. The package includes readable TypeScript examples and compiled JavaScript examples; no access to the private nullbound repository is needed.

Game installation
From game-portfolio/games/<slug>/package.json, add:

{
  "dependencies": {
    "@nullbound/core": "file:../../../vendor/nullbound-core-0.1.1.tgz"
  }
}
Run npm install in that game and commit its updated manifest and lockfile together with the vendor files. Existing CI can then run npm ci from a full repository checkout. Nullbound has no runtime npm dependencies and does not require a private registry. Imports must use the package name (never relative file paths into vendor/):

import { EngineHost, DeterministicPRNG } from '@nullbound/core';
After installation, run the packaged examples from the game's directory with Node 26 (the project's development/CI major version):

node node_modules/@nullbound/core/dist/examples/seeded-layout.js
node node_modules/@nullbound/core/dist/examples/state-replay.js
Versions, integrity, and updates
0.1.1: current documentation/examples package. Built from the local nullbound working tree based on 7cc384d013cfdfc0b241c6fdaf7a51953405d9b5, with the README, corrected guide, tested examples, and package-script/version changes. Engine implementation is unchanged.

0.1.0: original archive from that clean source commit, retained unchanged.

From the repository root, verify both archives:

(cd vendor && shasum -a 256 -c SHA256SUMS)
For future releases, run npm ci, npm test, and npm pack in the nullbound source checkout. Both npm test and the pack lifecycle build/typecheck/run the examples; npm test also runs the engine suite. Copy the new archive here with its original npm filename, update this entry point and SHA256SUMS, and record the source revision. Use a new version for changed contents.

This documentation does not install nullbound or change any game. Verification of this package is local; it does not imply a hosted CI run.