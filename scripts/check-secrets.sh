#!/usr/bin/env bash
# Fails if a real-looking secret is tracked. Run before every push.
set -euo pipefail
cd "$(dirname "$0")/.."
bad=0
if git ls-files --error-unmatch .env >/dev/null 2>&1; then echo "FAIL: .env is tracked"; bad=1; fi
if git grep -nE 'AIza[0-9A-Za-z_-]{30,}|FIREBASE_APPCHECK_DEBUG_TOKEN *= *["'"'"'][0-9a-fA-F-]{20,}|6L[0-9A-Za-z_-]{38}' -- . ':!package-lock.json' ':!scripts/check-secrets.sh' >/dev/null; then
  echo "FAIL: possible key or debug token in tracked files"; git grep -nE 'AIza|APPCHECK_DEBUG_TOKEN' -- . ':!package-lock.json' ':!scripts/check-secrets.sh' || true; bad=1
fi
[ $bad -eq 0 ] && echo "OK: no secrets found in tracked files"
exit $bad
