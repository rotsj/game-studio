# Dreadkeep deployment and local scorebook

This repository contains a Cloudflare Pages Function at `functions/api/leaderboard.ts`. It accepts a daily replay only after `verifyReplay` recreates a legal daily win; accepted rows are written through the `LEADERBOARD` KV binding with a 30-day TTL. A real KV namespace is now bound as `LEADERBOARD` in `wrangler.jsonc`, and the existing local Cloudflare OAuth session is usable. Dreadkeep is [deployed on Pages](https://small-worlds-dreadkeep.pages.dev). Both hosted browser engines passed saved offline continuation. The live replay endpoint accepted a legal score, rejected forged and malformed requests, and returned rankings; its temporary QA row was then removed. See `evidence/production-leaderboard.json`.

## Local proof

The recorded local command was:

```sh
npx wrangler pages dev dist --kv=LEADERBOARD --port=4430
```

This supplies a local KV binding named `LEADERBOARD` to the Pages Function. `evidence/local-leaderboard.json` records the resulting accepted POST (`200`, score `7221`, one ranked row) and rejected invalid replay (`422`). It is evidence of the local endpoint only, not a public deployment or a load/security certification.

Cloudflare documents local Pages KV bindings through the `--kv` option in its [Pages Functions bindings guide](https://developers.cloudflare.com/pages/functions/bindings/) and lists `--kv` for `wrangler pages dev` in the [Wrangler Pages command reference](https://developers.cloudflare.com/workers/wrangler/commands/pages/).

## Verified production deployment

`wrangler.jsonc` declares the Pages project, compatibility date, client output and `LEADERBOARD` KV binding. The deployed worker and client are available at [Dreadkeep](https://small-worlds-dreadkeep.pages.dev). The 135-unit and complete 32-browser suites passed; four additional browser checks validated live-state observation. Production browser and API records are retained in `evidence/`.

The normal redeployment command is `npx wrangler pages deploy dist --project-name small-worlds-dreadkeep --branch main`, after validating the new build. No force flag is needed for this existing project.

### Creating a Pages project

This repository already has its intended Pages project configuration; existing-project commands do not need a force flag. If an authorized operator must create a Pages project for the first time with Wrangler 4.169.1, use `--force` on that initial Pages-project creation command. It prevents Wrangler from automatically delegating the request to Workers creation. This is an initial-creation compatibility detail, not a requirement for normal deployment, local development, or an existing Pages project.

Cloudflare's [Pages Wrangler configuration documentation](https://developers.cloudflare.com/pages/functions/wrangler-configuration/) explains that a Wrangler file becomes configuration source of truth for a Pages deployment and recommends reviewing it against dashboard settings before deployment. Its [KV binding documentation](https://developers.cloudflare.com/kv/concepts/kv-bindings/) describes namespace bindings and the default local-development isolation from production data.

The web scorebook is deployed and verified. Native Game Center and account synchronization are not implemented.
