#!/usr/bin/env bash
# Rebuilds the two lines the owner copies (sync and add-all) from their sources.
set -euo pipefail
cd "$(dirname "$0")"
node build-bookmarklets.mjs > /tmp/ym-bookmarklets.$$
sed -n 2p /tmp/ym-bookmarklets.$$ | tr -d '\n' > add-all.bookmarklet.txt
sed -n 5p /tmp/ym-bookmarklets.$$ | tr -d '\n' > sync.bookmarklet.txt
rm -f /tmp/ym-bookmarklets.$$
wc -c add-all.bookmarklet.txt sync.bookmarklet.txt
