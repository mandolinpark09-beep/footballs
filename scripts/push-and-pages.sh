#!/bin/sh
# Push /workspace/tactiq to GitHub and switch Pages on (run once the repo exists).
set -e
cd /workspace/tactiq
git remote remove origin 2>/dev/null || true
git remote add origin https://github.com/mandolinpark09-beep/tactiq.git
git branch -M main
git push -u origin main

echo "--- enabling GitHub Pages (GitHub Actions source) ---"
gh api -X POST repos/mandolinpark09-beep/tactiq/pages \
  -H "Accept: application/vnd.github+json" \
  -f build_type=workflow 2>&1 || gh api -X PUT repos/mandolinpark09-beep/tactiq/pages \
  -H "Accept: application/vnd.github+json" -f build_type=workflow 2>&1 || true

echo "--- pages state ---"
gh api repos/mandolinpark09-beep/tactiq/pages --jq '{status,html_url,build_type,source}' 2>&1 || true
