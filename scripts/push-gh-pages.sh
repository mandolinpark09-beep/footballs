#!/bin/sh
# Fallback deploy: publish the built dist/ to a gh-pages branch.
# Use when the GitHub Actions workflow cannot run (e.g. the push token has no
# `workflows` permission, so .github/workflows/deploy.yml cannot be committed).
# Runs inside a git worktree of this repo so the repo's git credentials apply.
set -e
cd /workspace/tactiq
REPO_URL=$(git remote get-url origin)
export PATH=/workspace/.tools/node/bin:$PATH

npm run build

WT=/tmp/footballs-ghp
git worktree remove --force "$WT" 2>/dev/null || true
rm -rf "$WT"
git worktree add --detach "$WT"
cd "$WT"
git checkout --orphan gh-pages
git rm -rf -q . || true
cp -r /workspace/tactiq/dist/. .
# Pages must not run Jekyll over the bundle
touch .nojekyll
git add -A
git -c user.email=362197721+mandolinpark09-beep@users.noreply.github.com -c user.name=mandolin commit -q -m "deploy: TactiQ 1.0 build"
git push "$REPO_URL" gh-pages
cd /workspace/tactiq
git worktree remove --force "$WT"

echo "--- point Pages at the branch ---"
gh api -X POST repos/mandolinpark09-beep/footballs/pages -f source[branch]=gh-pages -f source[path]=/ 2>&1 ||
  gh api -X PUT repos/mandolinpark09-beep/footballs/pages -f source[branch]=gh-pages -f source[path]=/ 2>&1 || true
gh api repos/mandolinpark09-beep/footballs/pages --jq '{status,html_url}' 2>&1 || true
