#!/bin/sh
# Fallback deploy: publish the built dist/ to a gh-pages branch.
# Use only when the GitHub Actions workflow cannot run.
set -e
cd /workspace/tactiq
export PATH=/workspace/.tools/node/bin:$PATH

npm run build

rm -rf /tmp/tactiq-ghp
mkdir -p /tmp/tactiq-ghp
cp -r dist/. /tmp/tactiq-ghp/
# Pages must not run Jekyll over the bundle
touch /tmp/tactiq-ghp/.nojekyll

cd /tmp/tactiq-ghp
git init -q
git checkout -q -b gh-pages
git add -A
git -c user.email=mandolin.park.09@gmail.com -c user.name=mandolin commit -q -m "deploy: TactiQ 1.0 build"
git push -f https://github.com/mandolinpark09-beep/tactiq.git gh-pages

echo "--- point Pages at the branch ---"
gh api -X POST repos/mandolinpark09-beep/tactiq/pages -f source[branch]=gh-pages -f source[path]=/ 2>&1 ||
  gh api -X PUT repos/mandolinpark09-beep/tactiq/pages -f source[branch]=gh-pages -f source[path]=/ 2>&1 || true
gh api repos/mandolinpark09-beep/tactiq/pages --jq '{status,html_url}' 2>&1 || true
