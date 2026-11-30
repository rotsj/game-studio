# Volume Five — two additional portrait games

| Game | Content and replay | Art direction reference |
| --- | --- | --- |
| 27 Junction Bloom | 48 railway timetables combining traffic, ordered stops, timed bridges, cargo and return routing; daily and endless; earned book stamps and best-beat records | [Railbound](https://apps.apple.com/us/app/railbound/id1636439801); original sky/meadow/tomato railway art |
| 28 Saffron Shift | 48 shifts, 12 recipes, three simultaneous stations, six service rules; four earned tools with two slots; daily and seeded endless services | [Papa’s Freezeria](https://apps.apple.com/us/app/papas-freezeria-to-go/id824305459); original tomato/enamel-blue/saffron café art |

Both games are standalone portrait PWAs with original local artwork/audio, interactive onboarding, endings, meaningful failure states, replay records, strict saves, separate sound/motion settings, background pause, install icons, offline caching and safe waiting updates. No ads or purchases.

## Playability and scope

Junction Bloom's legal-command solver clears 48/48 sheets, versus 0/48 by blind dispatch. Routes require 10–20 beats; 15 need waiting and 26 use the return route. Six families combine actual graph traversal constraints. The network grammar is shared, with different goals, traffic and branches; it is not marketed as 48 unrelated maps.

Saffron Shift's standard-equipment policy clears 48/48 canonical shifts, 480/480 varied career cases and 80/80 endless seeds. The canonical comparison is 48/48 versus 44/48 for a capable FIFO/clean-first baseline, with 390 versus 385 plates served. Shifts require 14–32 decision beats in that policy. Different deadlines, burn windows, cleaning requirements, VIP priorities and station access change scheduling choices.

These are automated reachability/strategy measurements, not estimates of human completion time. No hours-long human retention study or physical iPhone test is claimed.

## Local verification and CI

Saffron Shift passed 10 unit/session checks, lint/types/build and 24 Chromium/WebKit cases, including all 48 shifts in both engines and the campaign ending. Eight focused browser checks passed after final artwork and save validation changes; 14 platform checks passed with the final onboarding screenshots. Its full distribution is 52,718 bytes (game JavaScript 10,543 bytes gzip).

Junction Bloom passed nine rules/mechanics checks and lint/types/build. Its full distribution is 44,486 bytes (game JavaScript 8,724 bytes gzip). All 18 Chromium/WebKit cases passed, including both complete 48-sheet touch campaigns, four-service daily rollover, exact saves, endless loss/retry and offline update/cache recovery. Hosted CI is the remaining verification gate. Both games have 320/440 touch layouts, offline/waiting-update/cache tests, and generated screenshots/reports kept outside Git.

The game manifest, isolated path-filtered workflows and shared manual game selector now include 28 games. The 52 shared-tooling checks pass. Deployments remain manual and false by default; no deployment has been triggered and no workflow artifacts are created.
