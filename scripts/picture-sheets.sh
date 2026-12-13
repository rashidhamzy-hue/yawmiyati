#!/usr/bin/env bash
# Contact sheets for a look at main pictures (session 12). Input: a file with one product per line,
#   <name> <picture-id> <picture-id> ...      (the ids of brain_listings.media, in order; the first is the main picture)
# Output: <out-dir>/<name>.jpg, pictures numbered from 1, four per row (scripts/session-photos.py). Photos are cached
# outside the repository and are never committed.
set -euo pipefail
list="$1"; out="${2:-$HOME/picture-sheets}"; mkdir -p "$out"
here="$(cd "$(dirname "$0")" && pwd)"
while read -r name ids; do
  [ -z "$name" ] && continue
  # Studio pictures (session 16) live in our own bucket; a session reads its local copy from the studio folder first.
  urls=(); for id in $ids; do case "$id" in
    studio-*) u="${id#studio-}"; urls+=("https://skhtunkknshvolturqlm.supabase.co/storage/v1/object/public/product-media/studio/$u");;
    *) urls+=("https://media.taager.com/$id");; esac; done
  python3 "$here/session-photos.py" "$out/$name.jpg" "${urls[@]}"
done < "$list"
echo "sheets in $out"
