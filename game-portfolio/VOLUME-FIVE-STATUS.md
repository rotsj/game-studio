# Volume Five — implementation status

Requested: two additional complete portrait games under SPEC.md and the established App Store-inspired visual/depth/CI requirements. Classification: expansion epic, with two independently testable game features and portfolio integration.

1. Game 27 railway dispatch: independent rules/content, original art and touch UI, earned progression, replay modes, persistence/audio/PWA, legal-action policy and browser tests.
2. Game 28 restaurant time management: distinct kitchen rules/content, original shop UI, earned equipment, replay modes, persistence/audio/PWA, legal-action policy and browser tests.
3. Integration: register both games, generate isolated workflows and manual deployment choices, verify ignore rules/no tracked output, inspect screenshots, measure distributions, push and monitor hosted CI.

Preserve all existing game source. No deployment is authorized; deployment stays manual and false by default. No workflow artifacts. Record observed results, not estimates of human retention.

Current: both games are implemented. Unit tests, lint/types, builds, workflow generation and repository hygiene pass. Saffron Shift has passed its full 48-shift touch campaign in both browser engines. Junction Bloom passed all 18 browser cases, including all 48 sheets through touch in both engines. All six required visual states were captured and inspected. Hosted CI passed for both games and repository policy. Final audit: all 28 game directories match their passing runs, every deployment skipped, zero Actions artifacts, and no tracked generated output. Results and links are in [the quality report](VOLUME-FIVE-QUALITY-REPORT.md). Existing 26 game source directories are unchanged.
