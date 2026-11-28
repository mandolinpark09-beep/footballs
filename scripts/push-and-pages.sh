#!/bin/sh
# Push /workspace/tactiq to GitHub and switch Pages on.
set -e
cd /workspace/tactiq
REPO=mandolinpark09-beep/footballs
export PATH=/workspace/.tools/node/bin:$PATH
git remote remove origin 2>/dev/null || true
git remote add origin https://github.com/$REPO.git
git branch -M main
git push -u origin main

echo "--- enabling GitHub Pages (GitHub Actions source) ---"
gh api -X POST repos/$REPO/pages \
  -H "Accept: application/vnd.github+json" \
  -f build_type=workflow 2>&1 || gh api -X PUT repos/$REPO/pages \
  -H "Accept: application/vnd.github+json" -f build_type=workflow 2>&1 || true

echo "--- pages state ---"
gh api repos/$REPO/pages --jq '{status,html_url,build_type,source}' 2>&1 || true
