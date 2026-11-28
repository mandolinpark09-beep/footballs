#!/bin/sh
# Fallback deploy: publish the built dist/ to a gh-pages branch.
# Use only when the GitHub Actions workflow cannot run.
set -e
cd /workspace/tactiq
REPO=mandolinpark09-beep/footballs
export PATH=/workspace/.tools/node/bin:$PATH

npm run build

rm -rf /tmp/footballs-ghp
mkdir -p /tmp/footballs-ghp
cp -r dist/. /tmp/footballs-ghp/
# Pages must not run Jekyll over the bundle
touch /tmp/footballs-ghp/.nojekyll

cd /tmp/footballs-ghp
git init -q
git checkout -q -b gh-pages
git add -A
git -c user.email=mandolin.park.09@gmail.com -c user.name=mandolin commit -q -m "deploy: TactiQ 1.0 build"
git push https://github.com/$REPO.git gh-pages

echo "--- point Pages at the branch ---"
gh api -X POST repos/$REPO/pages -f source[branch]=gh-pages -f source[path]=/ 2>&1 ||
  gh api -X PUT repos/$REPO/pages -f source[branch]=gh-pages -f source[path]=/ 2>&1 || true
gh api repos/$REPO/pages --jq '{status,html_url}' 2>&1 || true
