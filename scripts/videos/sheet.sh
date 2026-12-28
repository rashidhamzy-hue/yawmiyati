#!/usr/bin/env bash
# One picture of every second of each video, for checking. Usage: sheet.sh OUTDIR video.mp4...
set -eu
out=$1; shift; mkdir -p "$out"
for f in "$@"; do
  ffmpeg -v error -y -i "$f" -vf "fps=1:start_time=0.5:round=up,scale=360:-1,tile=${COLS:-6x3}:padding=6" -frames:v 1 "$out/$(basename "${f%.mp4}").jpg"
done
