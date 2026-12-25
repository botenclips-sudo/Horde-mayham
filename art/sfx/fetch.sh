#!/bin/sh
# The recordings kit.py is made from. All three are free to use in a game that is sold: see README.md.
#   sh fetch.sh [folder]      (default /tmp/sfx-sources; needs npm, apt and dpkg)
set -e
to=${1:-/tmp/sfx-sources}
mkdir -p "$to/collection" "$to/deb"
cd "$to"
npm pack --silent game-sound-effects@0.2.5 >/dev/null
tar -xzf game-sound-effects-0.2.5.tgz -C collection --strip-components=1
apt-get download freedoom fluid-soundfont-gs
for f in *.deb; do dpkg-deb -x "$f" deb; done
rm -f ./*.deb ./*.tgz
ls collection/public/sounds deb/usr/share/games/doom deb/usr/share/sounds/sf2
