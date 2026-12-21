#!/usr/bin/env bash
# Build the audit funnel and push it to the deploy-audit branch.
# Hostinger auto-deploys that branch to https://audit.funnelops.agency within about a minute.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 funnel-audit/build.py
W=$(mktemp -d)
git fetch -q origin deploy-audit
git worktree add -q "$W" origin/deploy-audit
cp funnel-audit/index.html funnel-audit/thank-you.html "$W/"
mkdir -p "$W/assets" && rm -rf "$W/assets/video" && cp -r funnel-audit/assets/video "$W/assets/"
cd "$W"
git add -A
if git diff --cached --quiet; then echo "Nothing changed; site already up to date."; else
  git commit -qm "Update audit funnel site" && git push -q origin HEAD:deploy-audit && echo "Pushed. Live on audit.funnelops.agency in about a minute."
fi
cd - >/dev/null && git worktree remove --force "$W"
