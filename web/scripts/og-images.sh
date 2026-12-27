#!/usr/bin/env bash
# Redraws the link-preview images in public/og/ from og/*.html. Needs Google Chrome and ImageMagick.
# WhatsApp skips large previews, so keep each JPEG under 300 KB.
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

draw() {
  "$CHROME" --headless=new --use-angle=metal --allow-file-access-from-files --hide-scrollbars --user-data-dir="$tmp/$1" --window-size=1200,630 \
    --force-device-scale-factor=1 --virtual-time-budget=15000 --screenshot="$tmp/$1.png" "file://$PWD/og/$1.html" 2>/dev/null
  magick "$tmp/$1.png" -strip -quality 88 "public/og/$1.jpg"
}
draw home & a=$!
draw awards & b=$!
wait "$a"
wait "$b"
ls -l public/og
