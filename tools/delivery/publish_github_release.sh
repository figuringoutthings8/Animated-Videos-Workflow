#!/usr/bin/env bash
# Publish a QC-passed deliverable as a GitHub release asset and print a plain
# browser download URL. Use this instead of raw https://8000-<sandboxId>.e2b.app
# preview links: sandboxes with private traffic (E2B default since 2026-10-30)
# reject those at the edge with "403 Missing traffic access token" because a
# browser navigation cannot attach the required e2b-traffic-access-token header.
#
# Usage: tools/delivery/publish_github_release.sh <asset> <tag> ["release title"]
# Example:
#   tools/delivery/publish_github_release.sh \
#     deliverables/ep01-sun-disappeared/10_EXPORTS/final.mp4 \
#     ep01-sun-disappeared "EP01 - What If the Sun Disappeared? (60s, 1080x1920)"
set -euo pipefail

if [ $# -lt 2 ]; then
  echo "usage: $0 <asset> <tag> [title]" >&2
  exit 2
fi
ASSET=$1
TAG=$2
TITLE=${3:-$TAG}

if [ ! -f "$ASSET" ]; then
  echo "ERROR: no such file: $ASSET" >&2
  exit 2
fi

REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner)
BRANCH=$(git rev-parse --abbrev-ref HEAD)
NAME=$(basename "$ASSET")

if gh release view "$TAG" >/dev/null 2>&1; then
  # Tag exists (retry / updated cut): replace the asset in place.
  gh release upload "$TAG" "$ASSET" --clobber
else
  # Create the tag on the current branch so no other branch is ever pushed.
  gh release create "$TAG" "$ASSET" --target "$BRANCH" --title "$TITLE" \
    --notes "QC-passed deliverable published by the delivery workflow (AGENT_WORKFLOW §E)."
fi

echo "Download URL: https://github.com/${REPO}/releases/download/${TAG}/${NAME}"
