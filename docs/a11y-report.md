# Accessibility and E2E report

Run: `npm run build && npx vite preview --port 4173` then `python3 tests/e2e/e2e.py` (Chrome + axe-core, WCAG 2 A/AA, 21 AA).

## E2E results

- PASS: home shows 4 big buttons >=72px
- PASS: home call link is tel:999 (BD default)
- PASS: axe home: no serious/critical
- PASS: axe onboarding: no serious/critical
- PASS: plan opens with hash #plan
- PASS: plan has numbered steps
- PASS: unverified banner present (packs ship pending)
- PASS: axe plan: no serious/critical
- PASS: readiness above 0 after a tick
- PASS: phase filter limits phases
- PASS: axe me: no serious/critical
- PASS: focus lands on h1 for #me
- PASS: axe how: no serious/critical
- PASS: focus lands on h1 for #how
- PASS: axe settings: no serious/critical
- PASS: focus lands on h1 for #settings
- PASS: axe sos: no serious/critical
- PASS: focus lands on h1 for #sos
- PASS: test mode: unsafe AI output rejected, base plan shown
- PASS: inspector marks test runs
- PASS: T08 offline: home loads with network off
- PASS: T08 offline: plan renders from local data
- PASS: locked: emergency call still visible
- PASS: wrong PIN rejected
- PASS: right PIN unlocks
- PASS: no page errors

## axe findings per screen (all impacts; serious/critical must be zero)

- home: none
- onboarding: none
- plan: none
- me: none
- how: none
- settings: none
- sos: none

Not covered: real screen-reader runs (NVDA, TalkBack), Lighthouse, real devices. Do these before claiming full conformance.
## Lighthouse (Nov 27, headless Chrome, software rendering, app start screen)
Accessibility 100, Best practices 100, Performance 51. Performance is low because the 3D scene runs on a software renderer here and the bundle includes three.js; re-measure on a real device before quoting it. Run it yourself: `npx lighthouse <url> --only-categories=accessibility,performance`.
