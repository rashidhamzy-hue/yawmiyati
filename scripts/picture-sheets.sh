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
  urls=(); for id in $ids; do urls+=("https://media.taager.com/$id"); done
  python3 "$here/session-photos.py" "$out/$name.jpg" "${urls[@]}"
done < "$list"
echo "sheets in $out"
