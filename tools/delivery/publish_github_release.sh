#!/usr/bin/env bash
# Publish a QC-passed deliverable as a plain browser download URL.
#
# Path 1 (preferred): GitHub release asset via `gh release upload`.
#   Needs uploads.github.com reachable from this environment.
# Path 2 (fallback, works when uploads.github.com is egress-blocked — true in
#   the Arena sandbox): commit the file under deliverables' sibling folder
#   `deliveries/` on the CURRENT branch and serve it as a raw.githubusercontent
#   URL. git push to github.com is allowed even when uploads.github.com is not.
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

# Ensure a release exists for the tag (best-effort; not required for path 2).
if ! gh release view "$TAG" >/dev/null 2>&1; then
  gh release create "$TAG" --target "$BRANCH" --title "$TITLE" \
    --notes "QC-passed deliverable published by the delivery workflow (AGENT_WORKFLOW §E)." \
    >/dev/null 2>&1 || true
fi

# ---- Path 1: release asset upload (may be egress-blocked) --------------------
if gh release upload "$TAG" "$ASSET" --clobber >/dev/null 2>&1; then
  echo "File page (click -> Download button): https://github.com/${REPO}/releases/tag/${TAG}"
  echo "Download URL: https://github.com/${REPO}/releases/download/${TAG}/${NAME}"
  exit 0
fi

# ---- Path 2: commit under deliveries/ and use the raw URL -------------------
DEST="deliveries/${TAG}/${NAME}"
mkdir -p "$(dirname "$DEST")"
cp "$ASSET" "$DEST"
if ! git ls-files --error-unmatch "$DEST" >/dev/null 2>&1 || \
   ! git diff --quiet -- "$DEST"; then
  git add "$DEST"
  git commit -m "delivery: publish ${TAG} (${NAME})" -- "$DEST" >/dev/null
  git push origin "$BRANCH" >/dev/null 2>&1
fi

# Verify the file is reachable through the API and print the browser URL.
DL=$(gh api "repos/${REPO}/contents/${DEST}?ref=${BRANCH}" -q .download_url 2>/dev/null || true)
if [ -n "$DL" ]; then
  echo "File page (click -> Download button): https://github.com/${REPO}/blob/${BRANCH}/${DEST}"
  echo "Download URL: ${DL}"
else
  echo "ERROR: upload blocked and raw URL could not be verified for ${DEST}" >&2
  exit 1
fi
