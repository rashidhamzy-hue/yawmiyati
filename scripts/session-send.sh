#!/usr/bin/env bash
# Session mode: commit files to the data branch `brain-session`, push, and have the workflow
# "Brain session answers" write them to the database. Prints the workflow's result lines.
#
#   scripts/session-send.sh answers/sa/w4-1.json answers/sa/w4-2.json
#   scripts/session-send.sh control/sa-005-start.json
#
# Paths are relative to the brain-session checkout (default /home/claude/bs; set BS_DIR to change).
# The first run clones the branch. Needs `gh` (signed in) and push access to the repository.
set -euo pipefail
REPO=rashidhamzy-hue/yawmiyati
BS=${BS_DIR:-/home/claude/bs}
if [ ! -d "$BS/.git" ]; then
  git clone -q --single-branch --branch brain-session "https://github.com/$REPO" "$BS"
fi
[ $# -gt 0 ] || { echo "usage: $0 <file> [file…]  (paths inside $BS)"; exit 2; }
cd "$BS"
git pull -q --rebase origin brain-session
git add "$@"
git diff --cached --quiet || git -c user.email=noreply@anthropic.com -c user.name=Claude commit -qm "Session answers: $# files"
git push -q origin brain-session
before=$(gh api "repos/$REPO/actions/workflows/session-answers.yml/runs?per_page=1" --jq '.workflow_runs[0].id // 0')
gh api -X POST "repos/$REPO/actions/workflows/session-answers.yml/dispatches" -f ref=main -f "inputs[files]=$*"
id=$before
for _ in $(seq 1 30); do
  sleep 5
  id=$(gh api "repos/$REPO/actions/workflows/session-answers.yml/runs?per_page=1" --jq '.workflow_runs[0].id')
  [ "$id" != "$before" ] && break
done
for _ in $(seq 1 40); do
  s=$(gh api "repos/$REPO/actions/runs/$id" --jq '.status')
  [ "$s" = completed ] && break
  sleep 10
done
gh run view "$id" -R "$REPO" --log 2>/dev/null | grep -E "\.json: |written of|failed" | sed 's/.*Z //' | tail -40
