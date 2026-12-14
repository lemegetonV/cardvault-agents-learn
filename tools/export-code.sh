#!/usr/bin/env bash
# Copies the agentic layer's code from a CardVault checkout into data/cardvault/, so the build
# can check that every code excerpt in a lesson still matches the real file.
# Usage: tools/export-code.sh ../cardvault   (then set cardvaultCommit in content/site.mjs)
set -euo pipefail
repo="${1:?path to the cardvault repo}"
dest="$(dirname "$0")/../data/cardvault"
rm -rf "$dest" && mkdir -p "$dest"
(cd "$repo" && git ls-files -- app/services/agent app/shared/db.py app/shared/security.py scripts/smoke-agent.sh evals .github/workflows/agent-evals.yml) | grep -v package-lock.json | while read -r f; do
  mkdir -p "$dest/$(dirname "$f")" && cp "$repo/$f" "$dest/$f"
done
echo "Copied $(find "$dest" -type f | wc -l) files into data/cardvault (from $(git -C "$repo" rev-parse --short HEAD))"
