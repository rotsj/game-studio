# Volume Four — two additional portrait games

## Delivery

| Game | Category and replay structure | Palette reference | Local verification |
| --- | --- | --- | --- |
| 25 Velvet Vault | Dice heist; six rules, 48 collectible treasures, 12-mark runs, four tools, two crew slots, dated daily and endless | Dicey Dungeons; original cream/teal/coral poster art | 240-seed tactical/naive comparison, all treasures reachable, full victory/loss, 22 browser checks |
| 26 Ember Choir | Tactical chains; 72 boards, six objective families, four relics/three slots, turn records, four-verse daily and endless streak | Grindstone; original violet/pink/lime/gold creatures | 72/72 stock-policy wins; all 72 completed by touch in both engines; 22 browser checks |

Both games are independent offline PWAs with locked dependencies, original local icons/art/audio, settings, onboarding, persistence, lifecycle handling, credits, design notes, deployment configuration and isolated GitHub workflows. Neither has ads or purchases.

The two complete distributions are approximately 45 KB and 47 KB respectively. Each gameplay viewport fits 320×640 and 440×956 with 44px minimum control targets. Generated builds, screenshots, browser reports and caches remain ignored. No workflow uploads or downloads artifacts.

## CI and manual deployment

The shared workflow now has `workflow_dispatch` as well as `workflow_call`. Its **Run workflow** control accepts a game choice and a `deploy` checkbox that defaults to false. A hosted manual verification on commit `0abebedf5d107a3e64a878458208a59a697ed4f6` succeeded with deployment skipped: [run 46508853314](https://github.com/rotsj/game-studio/actions/runs/46508853314).

The chooser and per-game wrappers now include all 26 games. Hosted CI passed on source commit `fb0bfe12717a39f1b60ee5d991ebb744522ad745`:

- [Velvet Vault — run 46514895348](https://github.com/rotsj/game-studio/actions/runs/46514895348): 6 rules/session tests and 22 Chromium/WebKit checks; deployment skipped.
- [Ember Choir — run 46514895698](https://github.com/rotsj/game-studio/actions/runs/46514895698): 11 rules/policy tests and 22 Chromium/WebKit checks; deployment skipped.
- [Repository policy — run 46514895345](https://github.com/rotsj/game-studio/actions/runs/46514895345): 50 tooling checks passed.

The final API/source audit found 26/26 game directories identical to their latest successful hosted run, all 26 deployment jobs skipped, and repository-wide GitHub Actions artifact count zero. The 27 ignore files match, and no generated output is tracked. No deployment was triggered.

## Evidence boundaries

The policy comparisons test real actions and failure conditions; they do not inject completed objectives or unearned equipment. Velvet Vault's tactical policy won 240/240 versus 84/240 naive cases; Ember Choir won 72/72 versus 0/72 naive boards. All 48 treasures and all six puzzle families are covered.

These results establish substantial reachable content and different decisions. They are not a claim of multi-hour human playtesting or proven retention. Physical iPhone Add to Home Screen, long-session battery behavior and production Cloudflare deployment remain user/device checks.
