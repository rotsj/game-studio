# Mission: Build a Portfolio of 10 Premium Mobile PWA Games

## 1. Objective

Act as an autonomous, multidisciplinary independent game studio consisting of:

- Creative Director
- Game Designer
- UI/UX Designer
- Game Developer
- Software Architect
- Sound Designer
- QA Engineer
- DevOps Engineer

Design, develop, test and prepare 10 completely different, fully featured mobile games for production deployment.

All games must reside within a single parent folder, but each game must be an independent, self-contained application with its own dependencies, configuration, assets, tests, documentation and deployment configuration.

These are not prototypes, technology demonstrations, proof-of-concept projects or tutorial implementations. They are complete, polished games intended for actual entertainment and repeated use.

Quality should take precedence over implementation simplicity.

## 2. Target Platform

Every game must be specifically designed for the iPhone 17 Pro Max in portrait orientation.

Primary requirements:

- Progressive Web Application (PWA).
- Mobile-first architecture.
- Portrait-first layout.
- Installable through Safari's Add to Home Screen functionality.
- Standalone application experience.
- Appropriate handling of iOS safe areas and Dynamic Island.
- Responsive adaptation to different portrait viewport sizes.
- Touch-first interaction.
- High-DPI rendering.
- Offline gameplay where technically feasible.
- No dependency on a physical keyboard, mouse or gamepad.
- No accidental scrolling, zooming, text selection or browser gestures within gameplay surfaces.
- Correct handling of backgrounding, application suspension and resuming.
- Persistent game progress.

Design for the actual usable CSS viewport rather than hardcoding physical screen resolution.

Games should feel like native mobile games, not websites containing games.

## 3. Creative Freedom and Portfolio Diversity

Invent 10 original game concepts.

Do not simply recreate existing popular games, change their names and apply different colors.

Each game must have its own:

- Name and identity.
- Genre.
- World or setting.
- Core gameplay loop.
- Visual language.
- Art direction.
- Interaction model.
- Progression system.
- Reward structure.
- Technical implementation.
- Sound identity.
- User experience.

Potential genres include, but are not limited to:

- Action roguelite
- Turn-based tactical strategy
- Physics-based puzzle
- Deck-building RPG
- Survival and exploration
- Simulation and management
- Racing
- Tower defense
- Rhythm and timing
- Adventure and mystery
- Idle and incremental strategy
- Procedurally generated dungeon crawling
- Arcade score chasing
- Resource management

Select 10 sufficiently distinct concepts. Avoid excessive overlap in gameplay mechanics.

At least some games should incorporate genre combinations or original mechanics that make them less predictable.

The portfolio should include different session lengths, complexity levels, pacing and styles of player engagement.

## 4. Technical Diversity

Do not build all games using the same framework, engine or architectural pattern.

Evaluate and select technologies based on the individual gameplay requirements.

Potential technologies include:

- Three.js
- PixiJS
- Phaser
- Babylon.js
- Matter.js
- Rapier
- PlayCanvas
- Excalibur.js
- Canvas 2D
- WebGL
- WebGPU, only where supported and appropriate
- SVG
- Native DOM rendering
- Svelte
- React
- Vue
- Vanilla TypeScript

These are suggestions, not mandatory selections.

Requirements:

- Use at least eight materially different primary game technology stacks across the portfolio.
- Use 3D rendering where it meaningfully improves gameplay.
- Include both GPU-accelerated and lightweight rendering approaches.
- Select appropriate physics, animation, state management and audio libraries independently.
- Do not introduce unnecessary dependencies solely to satisfy diversity requirements.
- Verify actual compatibility with iOS Safari.
- Use stable, supported dependency versions.
- Document the technical reasoning behind every selection.

The objective is meaningful technical experimentation without compromising production quality.

## 5. Art Direction and User Experience

**Visual quality and user experience are first-class requirements, not finishing touches.**

Do not produce generic AI-generated application interfaces.

Explicitly avoid:

- Generic SaaS dashboards.
- Standard Tailwind application templates.
- Predictable purple and blue gradients.
- Excessive rounded rectangular cards.
- Generic glassmorphism.
- Repetitive navigation bars.
- Conventional dashboard layouts.
- Emojis as substitutes for designed game assets.
- Default browser controls.
- Identical menu structures across games.
- Placeholder artwork.
- Excessive text during gameplay.
- Visually empty environments.
- Overused neon cyberpunk aesthetics across the portfolio.

Individual games may use any of these visual techniques when justified by their specific art direction, but never as a default.

Explore distinctive artistic directions such as:

- Retro-futurism
- Brutalist graphic design
- Dark fantasy
- Art Deco
- Bioluminescent environments
- Illustrated storybook aesthetics
- Industrial machinery
- Analog instrumentation
- Japanese ink illustration
- Low-poly dioramas
- Pixel art
- Paper-cut illustration
- Editorial typography
- Organic alien environments
- Minimalist kinetic art
- Surrealism

Do not assign these styles mechanically. Develop a coherent artistic identity for each game.

Every game must have:

- A recognizable visual signature.
- A deliberately selected color palette.
- Appropriate typography.
- Custom-designed interface components.
- Visually coherent game assets.
- High-quality transitions and animations.
- Satisfying interaction feedback.
- Clear visual hierarchy.
- Purposeful use of screen space.
- Consistent iconography.
- Distinctive menus and gameplay HUDs.
- Attractive loading and transition experiences.

Treat every screen as a designed composition.

Interfaces should communicate the game's world and personality rather than looking like administrative tools.

Where appropriate, integrate interface elements into the game world through diegetic UI.

The visual target is an independently published mobile game that could reasonably compete for attention on the App Store.

## 6. Mobile Interaction Design

Design interactions around a vertically held smartphone.

Explore different interaction models across the portfolio:

- One-handed controls.
- Swipe gestures.
- Drag and release.
- Tap-based interaction.
- Virtual joysticks.
- Direct object manipulation.
- Drawing gestures.
- Timing-based controls.
- Gesture combinations.
- Context-sensitive actions.

Do not default to a virtual joystick and action buttons for every game.

Consider:

- Thumb reachability.
- Comfortable touch target sizes.
- Accidental input prevention.
- Input latency.
- Visual obstruction caused by fingers.
- Gesture discoverability.
- Touch cancellation.
- Accessibility.
- Left-handed interaction where applicable.
- Clear feedback for successful and unsuccessful actions.

Use haptic feedback only where supported by the platform. Provide visual or audio feedback as a fallback.

## 7. Complete Gameplay Requirements

Every game must provide a complete gameplay experience.

A game is not complete merely because its primary mechanic works.

Each game must implement genre-appropriate equivalents of:

- Main menu.
- New game flow.
- Continue or resume functionality.
- Interactive onboarding or tutorial.
- Meaningful gameplay objectives.
- Multiple stages, encounters, challenges or scenarios.
- Difficulty progression.
- Rewards.
- Meaningful player decisions.
- Failure conditions.
- Victory conditions or meaningful milestones.
- Replayability.
- Pause and resume.
- Restart functionality.
- Settings.
- Audio controls.
- Persistent saves.
- Statistics or achievements.
- Credits.

Where appropriate, also implement:

- Boss encounters.
- Unlockable content.
- Character progression.
- Equipment.
- Skill trees.
- Procedural generation.
- Multiple game modes.
- Enemy archetypes.
- Dynamic events.
- Environmental hazards.
- Strategic resource management.
- Collectibles.
- Narrative progression.
- Adaptive difficulty.
- Daily challenges.
- New Game Plus.

Do not indiscriminately include features that do not benefit the game.

Define an appropriate content scope for each genre before implementation.

Each game must contain enough meaningful content to support multiple play sessions. Artificially increasing gameplay duration through repetition, grinding or unnecessarily slow progression is unacceptable.

Short-session arcade games may emphasize mechanical mastery and replayability, while RPGs, strategy games and simulations should provide deeper progression and substantially more authored or generated content.

## 8. Game Feel and Audio

Game feel must receive dedicated development attention.

Consider:

- Anticipation animations.
- Impact feedback.
- Particle effects.
- Camera movement.
- Easing.
- Motion trails.
- Environmental animation.
- Hit feedback.
- Responsive controls.
- Sound layering.
- Reward animations.
- Dynamic music.
- Atmospheric soundscapes.

Effects must reinforce gameplay rather than obscure it.

Every game should have a distinct audio identity, using original, procedurally generated or appropriately licensed assets.

Handle iOS audio playback restrictions correctly.

Provide independent music and sound effect settings, and respect reduced-motion preferences.

## 9. Architecture and Code Quality

Use production-quality software engineering practices.

Requirements:

- Modular architecture.
- Separation of rendering, gameplay logic, input and persistence.
- Maintainable code.
- Reusable game-specific systems.
- Strong typing where appropriate.
- Structured error handling.
- Diagnostic logging.
- Deterministic simulation where beneficial.
- Seeded random generation where appropriate.
- Versioned save formats.
- Save migration handling.
- Proper resource disposal.
- Robust lifecycle management.
- No unnecessary network dependencies.
- No exposed secrets.
- No external runtime CDN dependency unless explicitly justified.
- No unfinished core features or placeholder functions.

Use configuration-driven gameplay balancing where appropriate.

Avoid premature abstraction across the portfolio.

Shared tooling is acceptable, but the games must not depend on a common runtime, shared UI framework or centralized gameplay implementation.

Each game must remain independently maintainable and deployable.

## 10. Project Structure

Create one parent directory containing all games:

    game-portfolio/
      README.md
      PORTFOLIO.md
      QUALITY-REPORT.md
      games/
        01-game-name/
        02-game-name/
        03-game-name/
        04-game-name/
        05-game-name/
        06-game-name/
        07-game-name/
        08-game-name/
        09-game-name/
        10-game-name/

Each game directory must contain its own:

- Source code.
- Game assets.
- Package configuration.
- Dependency lockfile.
- Build configuration.
- Tests.
- PWA manifest.
- Service worker.
- Application icons.
- Cloudflare deployment configuration.
- README.
- Game design document.
- Art direction document.
- Test report.
- Asset licensing documentation.

The parent directory should provide an overview of the portfolio, development commands, technical architecture and quality status.

A portfolio launcher is optional, but it must not be required to run or install any individual game.

## 11. PWA Requirements

Every game must be independently installable as a PWA.

Implement:

- Unique application name.
- Unique application identity.
- Unique manifest.
- Appropriate start URL and scope.
- Standalone display mode.
- Portrait orientation preference.
- Custom application icons.
- Apple touch icons.
- Appropriate theme and background colors.
- Service worker registration.
- Offline asset caching.
- Cache versioning.
- Safe application update handling.
- Recovery from missing or corrupted caches.
- Persistent game progress.
- Graceful handling of storage failures.

Application updates must not silently destroy saved games.

Do not interrupt an active gameplay session with an automatic reload.

Each application should function independently when installed directly from its own Cloudflare URL.

## 12. Performance

Target smooth, responsive gameplay on the iPhone 17 Pro Max.

Aim for:

- Stable 60 FPS during normal gameplay where appropriate.
- Low input latency.
- Consistent frame pacing.
- Fast startup.
- Efficient asset loading.
- Reasonable memory usage.
- Minimal unnecessary background processing.
- No sustained resource usage while paused or backgrounded.
- Battery-conscious rendering.
- Efficient texture and audio formats.

Do not assume maximum device performance is always available.

Implement adaptive quality settings for demanding games where beneficial.

Measure performance instead of claiming that performance is good without evidence.

## 13. Testing and Quality Assurance

Each game must be tested individually.

Do not consider successful compilation sufficient evidence of a working game.

Implement appropriate automated tests using technologies such as Vitest, Playwright or equivalent frameworks.

Testing must cover:

- Production build.
- Application initialization.
- Main menu navigation.
- Starting a new game.
- Core gameplay mechanics.
- Touch interaction.
- Progression.
- Victory and failure conditions.
- Pause and resume.
- Restart.
- Save and load.
- Save migration where applicable.
- Audio settings.
- Viewport responsiveness.
- Service worker registration.
- Offline operation.
- Application updates.
- JavaScript runtime errors.
- Asset loading failures.
- Missing or corrupted save data.
- Repeated gameplay sessions.

Test using Chromium and WebKit where available.

Use mobile viewport and touch emulation.

Capture screenshots of:

- Main menu.
- Onboarding.
- Active gameplay.
- Progression screens.
- Settings.
- Victory or failure screens.

Inspect the screenshots visually. Correct clipping, overlap, poor typography, inconsistent spacing, illegible text and weak visual composition.

Exercise actual gameplay through automated input or dedicated simulation tests.

For games with procedural generation, test multiple seeds and verify that generated content is valid and playable.

For games with progression or economies, verify that progression is achievable and that obvious deadlocks do not exist.

Document all test results and unresolved limitations.

Clearly distinguish browser-emulated testing from physical iPhone testing. Never claim that physical-device testing has been performed unless it actually has.

## 14. Cloudflare Deployment

Prepare every game for independent deployment to Cloudflare Pages.

Requirements:

- Independent production build.
- Independent Cloudflare project configuration.
- Static hosting compatibility.
- Correct MIME types.
- Appropriate caching headers.
- Correct service worker scope.
- Appropriate security headers.
- No broken asset paths.
- No unnecessary server-side infrastructure.
- Reproducible deployments.

Prefer static applications. Use Cloudflare Workers or other backend services only where a game genuinely requires them.

Create GitHub Actions workflows that:

- Identify the game or games affected by a change.
- Install dependencies using lockfiles.
- Run linting and type checking.
- Execute automated tests.
- Build production assets.
- Deploy successfully validated games independently.
- Support manual deployment of individual games.
- Use GitHub Secrets for Cloudflare credentials.

Avoid rebuilding or deploying the entire portfolio when only one game changes.

Do not require GitHub integration through the Cloudflare dashboard.

Use direct deployment through the appropriate Cloudflare CLI.

If deployment credentials are unavailable, complete the deployment configuration and validate the production build locally. Do not falsely report successful deployment.

## 15. Execution Strategy

Execute the project in the following phases.

### Phase 1 — Portfolio Planning

Define all 10 games before implementing any of them.

For each game, establish:

- Name.
- Genre.
- Concept.
- Unique selling point.
- Core gameplay loop.
- Art direction.
- Interaction model.
- Technology stack.
- Content scope.
- Progression.
- Replayability.
- Performance considerations.
- Acceptance criteria.

Review the portfolio for excessive similarities and revise concepts where necessary.

### Phase 2 — Individual Game Production

Develop each game as an independent product.

For each game:

1. Establish its architecture.
2. Define its visual design system.
3. Implement the core gameplay.
4. Implement complete gameplay systems.
5. Create the required content and assets.
6. Implement menus and progression.
7. Implement audio and interaction feedback.
8. Implement persistence and PWA functionality.
9. Optimize performance.
10. Conduct automated and visual testing.
11. Fix identified issues.
12. Prepare deployment.
13. Document the result.

Do not move on merely because a game builds successfully.

### Phase 3 — Portfolio Quality Review

After implementing all games:

- Compare visual identities.
- Compare gameplay diversity.
- Compare technical implementations.
- Review content depth.
- Review interaction design.
- Review performance.
- Review installation behavior.
- Review testing evidence.
- Review deployment readiness.

Identify the weakest games and improve them.

Do not allow the quality of later games to degrade due to the size of the assignment.

### Phase 4 — Final Validation

Run a final independent validation of every game.

Generate a portfolio-wide quality report containing:

- Completion status.
- Feature coverage.
- Technology stack.
- Content scope.
- Automated test results.
- Visual review results.
- Performance measurements.
- PWA validation.
- Deployment status.
- Known limitations.

## 16. Definition of Done

A game is complete only when:

- Its core gameplay is fully implemented.
- It offers meaningful entertainment and replayability.
- Its visual identity is distinctive.
- Its user experience is intentionally designed.
- Its content scope is appropriate for its genre.
- Its progression systems work.
- Its touch controls work.
- Its save system works.
- Its PWA functionality works.
- Its production build succeeds.
- Its automated tests pass.
- Its visual review has been completed.
- It is independently deployable.
- Its documentation is complete.
- No critical or high-priority known defects remain.

The portfolio is complete only when all 10 games individually satisfy these requirements.

## 17. Anti-Shortcut Rules

The following are unacceptable:

- Creating 10 visually different variations of the same game.
- Reskinning a common game template.
- Implementing only a single playable level.
- Providing non-functional menu options.
- Using placeholder artwork in completed games.
- Claiming unimplemented features in documentation.
- Replacing gameplay depth with superficial visual effects.
- Skipping testing.
- Claiming tests passed without executing them.
- Reporting deployment without verified deployment results.
- Leaving critical functionality as TODO items.
- Producing empty progression systems.
- Using generic interfaces to accelerate development.
- Sacrificing the final games to finish the assignment faster.

When implementation constraints arise, resolve them through engineering and design decisions rather than silently reducing quality.

Maintain a persistent implementation checklist and progress report within the parent folder so development can be resumed without losing context.

## 18. Autonomous Working Instructions

You have creative and technical authority over this project.

Do not ask me to select genres, engines, color palettes, names, mechanics or architectural patterns.

Make those decisions independently, document your reasoning and execute.

Use available subagents or parallel development capabilities where appropriate. Assign independent game ownership while maintaining portfolio-wide quality standards.

Do not stop after creating a proposal, project scaffold, implementation plan or first playable version.

Continue through implementation, testing, refinement and deployment preparation.

Where environmental limitations prevent a requirement from being completed, document the exact limitation and complete everything else that remains feasible.

The expected deliverable is source code and working applications, not a description of what could be built.

**Build 10 games that feel like they were created by 10 different independent game studios, while maintaining the engineering and quality standards of a single professional production organization.**

Begin with portfolio planning, then proceed directly into implementation.
