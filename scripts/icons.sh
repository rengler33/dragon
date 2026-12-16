#!/bin/sh
# Renders icons/icon.svg into the PNG app icons in public/ (macOS: Chrome + sips).
set -e
cd "$(dirname "$0")/.."
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars \
  --window-size=512,512 --screenshot="$PWD/public/icon-512.png" "file://$PWD/icons/icon.svg" 2>/dev/null
sips -z 192 192 public/icon-512.png --out public/icon-192.png >/dev/null
sips -z 180 180 public/icon-512.png --out public/apple-touch-icon.png >/dev/null
