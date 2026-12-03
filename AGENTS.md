## Automated testing
- Always mute audio during automated game testing.
- Launch Chromium with --mute-audio.
- Do not disable audio in production builds.

## Shared game logic
- When evaluating shared simulation, seeded randomness, replay, or graph logic,
  start with [vendor/README.md](vendor/README.md) and its packaged nullbound guide.
- Read only the relevant example/API section. Recommend the smallest useful
  integration, its benefit, and verification; keeping the game unchanged is a
  valid result when nullbound adds no clear value.
