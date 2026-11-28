#!/usr/bin/env bash
# Copies the single source of truth (pack JSON + English/Bangla text) into the Android and iOS projects.
set -e
cd "$(dirname "$0")/.."
mkdir -p android/app/src/main/assets/packs ios/Everpath/Resources/packs
for h in flood cyclone winter-power heatwave; do
  cp src/packs/$h.v1.json android/app/src/main/assets/packs/; cp src/packs/$h.v1.json ios/Everpath/Resources/packs/
  for l in en bn; do cp src/i18n/packs/$h.$l.json android/app/src/main/assets/packs/; cp src/i18n/packs/$h.$l.json ios/Everpath/Resources/packs/; done
done
cp config/router.defaults.json android/app/src/main/assets/; cp config/router.defaults.json ios/Everpath/Resources/
echo synced
