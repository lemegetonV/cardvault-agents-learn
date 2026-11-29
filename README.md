# CardVault Agents

Learn to build and evaluate an AI agent, step by step, on CardVault's support assistant.

## Commands

```
npm install
node build.mjs          # builds dist/; fails on a bad code excerpt or a missing lesson
DRAFT=1 node build.mjs  # skips lessons not written yet
npm run preview         # serves dist/ on http://localhost:4321
tools/export-code.sh ../cardvault   # refresh data/cardvault from the cardvault repo
```

## Layout

- `content/site.mjs`: modules, lessons (`ready: true` when written) and the cardvault commit the site describes.
- `content/lessons/<id>.mjs`: one lesson each.
- `content/diagrams/agents.mjs`: the SVG diagrams.
- `content/pages/`: home and interview drill.
- `src/`: components, layout, styles, client script.
- `data/cardvault/`: the agent code copied from cardvault, used to check excerpts.

## Deploy

`.github/workflows/deploy.yml` deploys on every push to `main`. It needs the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
