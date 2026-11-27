#!/usr/bin/env bash
# Builds everpath-tester.zip: prebuilt app + nano-check page + guide. Run with your .env present for the FULL hybrid test.
# For the demo, set VITE_DEMO_APPROVE_PACK=true in .env so AI is not blocked by unverified packs (a red banner is shown).
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
rm -rf tester-pack && mkdir -p tester-pack
cp -r dist tester-pack/dist
cp docs/TESTER-GUIDE.md tester-pack/README.md
cat > tester-pack/start.sh <<'S'
#!/usr/bin/env bash
cd "$(dirname "$0")/dist"
(sleep 1; (xdg-open http://localhost:8080/nano-check.html || open http://localhost:8080/nano-check.html) >/dev/null 2>&1) &
if command -v python3 >/dev/null; then python3 -m http.server 8080; else npx --yes serve -l 8080 .; fi
S
chmod +x tester-pack/start.sh
cat > tester-pack/start.bat <<'B'
@echo off
cd /d "%~dp0dist"
start "" http://localhost:8080/nano-check.html
where python >nul 2>nul && (python -m http.server 8080 & goto :eof)
where py >nul 2>nul && (py -m http.server 8080 & goto :eof)
where npx >nul 2>nul && (npx --yes serve -l 8080 . & goto :eof)
echo Please install Python 3 from python.org, then run this file again.
pause
B
rm -f everpath-tester.zip && (cd tester-pack && zip -qr ../everpath-tester.zip .)
echo "Created everpath-tester.zip ($(du -h everpath-tester.zip | cut -f1))"
