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
git worktree prune
git branch -D gh-pages 2>/dev/null || true
rm -rf "$WT"
git worktree add --detach "$WT"
cd "$WT"
# 기존 gh-pages 끝에 커밋을 붙여 fast-forward로 배포 (강제 푸시 없음)
git fetch -q "$REPO_URL" gh-pages 2>/dev/null || true
if git show-ref --verify --quiet refs/remotes/origin/gh-pages; then
  git checkout -B gh-pages origin/gh-pages
else
  git checkout --orphan gh-pages
fi
# 이전 빌드 산출물 중 현재 빌드에 없는 파일까지 남지 않도록 비운 뒤 복사
find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -r /workspace/tactiq/dist/. .
# Pages must not run Jekyll over the bundle
touch .nojekyll
git add -A
git -c user.email=362197721+mandolinpark09-beep@users.noreply.github.com -c user.name=mandolin commit -q -m "deploy: TactiQ 1.0 build" || echo "(gh-pages: 변경 없음)"
git push "$REPO_URL" gh-pages
cd /workspace/tactiq
git worktree remove --force "$WT"

echo "--- point Pages at the branch ---"
gh api -X POST repos/mandolinpark09-beep/footballs/pages -f source[branch]=gh-pages -f source[path]=/ 2>&1 ||
  gh api -X PUT repos/mandolinpark09-beep/footballs/pages -f source[branch]=gh-pages -f source[path]=/ 2>&1 || true
gh api repos/mandolinpark09-beep/footballs/pages --jq '{status,html_url}' 2>&1 || true
