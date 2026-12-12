#!/bin/sh
# From repository root run sh draw/prepare.sh then npm install && npm run dev
# Visit /draw/ on the dev server. This leaves the original entry point intact.
set -eu
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git clone --filter=blob:none --no-checkout https://github.com/kalikeefbiz/BHLab "$tmp"
git -C "$tmp" checkout f212e4a8829be2a1fa46f581e60ac9e2e41be74f -- heartwell
cp -R "$tmp/heartwell/asset" "$tmp/heartwell/machine.js" "$tmp/heartwell/canyon.js" draw/
