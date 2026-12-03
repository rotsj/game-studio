# Evaluate and install nullbound

`@nullbound/core` is an optional toolkit for deterministic game state, seeded
randomness, replay/rewind, graph traversal, and bytecode rules. Rendering,
audio, input, and physics stay with the game. Choose only the parts that solve
a concrete problem; leaving a game unchanged is a valid assessment.

## Read before installing

The current package is `nullbound-core-0.1.1.tgz`. Its README is the canonical
decision guide for humans and agents. From the game-studio repository root:

```sh
tar -xOf vendor/nullbound-core-0.1.1.tgz package/README.md
```

Then read only what the task needs:

```sh
# Helper-only integration: reproducible random layouts and random-stream saves
tar -xOf vendor/nullbound-core-0.1.1.tgz package/examples/seeded-layout.ts
# State integration: actions, save/load, verified replay and rewind
tar -xOf vendor/nullbound-core-0.1.1.tgz package/examples/state-replay.ts
# Contracts and optional graph/bytecode features
tar -xOf vendor/nullbound-core-0.1.1.tgz package/docs/cartridge_development_guide.md
```

Before editing a game, identify its need, the relevant capability, what would
change, and how to verify the benefit. The full runtime is not required to use
a single helper. The package includes readable TypeScript examples and compiled
JavaScript examples; no access to the private nullbound repository is needed.

## Future game installation

From `game-portfolio/games/<slug>/package.json`, use:

```json
{
  "dependencies": {
    "@nullbound/core": "file:../../../vendor/nullbound-core-0.1.1.tgz"
  }
}
```

Run `npm install` in that game and commit its updated manifest and lockfile
together with the vendor files. Existing CI can then run `npm ci` from a full
repository checkout. Nullbound has no runtime npm dependencies and does not
require a private registry. Imports keep the package's original name:

```ts
import { EngineHost, DeterministicPRNG } from '@nullbound/core';
```

After installation, run the packaged examples from the game's directory with
Node 26 (the project's development/CI major version):

```sh
node node_modules/@nullbound/core/dist/examples/seeded-layout.js
node node_modules/@nullbound/core/dist/examples/state-replay.js
```

## Versions, integrity, and updates

- `0.1.1`: current documentation/examples package. Built from the local nullbound
  working tree based on `7cc384d013cfdfc0b241c6fdaf7a51953405d9b5`, with the README,
  corrected guide, tested examples, and package-script/version changes. Engine
  implementation is unchanged.
- `0.1.0`: original archive from that clean source commit, retained unchanged.

From the repository root, verify both archives:

```sh
(cd vendor && shasum -a 256 -c SHA256SUMS)
```

For future releases, run `npm ci`, `npm test`, and `npm pack` in the nullbound
source checkout. Both `npm test` and the pack lifecycle build/typecheck/run the
examples; `npm test` also runs the engine suite. Copy the new archive here with
its original npm filename, update this entry point and `SHA256SUMS`, and record
the source revision. Use a new version for changed contents.

This documentation does not install nullbound or change any game. Verification
of this package is local; it does not imply a hosted CI run.
