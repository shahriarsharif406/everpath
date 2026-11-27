# Everpath — Test Plan

Unit tests: Vitest in `tests/unit/`, run `npm test`. Manual tests: checklists in `tests/manual/`, result recorded as PASS/FAIL + date + browser/version.
Fixtures (`tests/fixtures/`): `profile-a.json` (wheelchair-manual, floor 2, alone, BD, en), `profile-b.json` (A + ventilator + deaf), `profile-c.json` (no needs, ground floor, EU, de), `flood.v1.json` copy with all steps `approved`, `expired-pack.json`, `unsafe-ai-outputs.json`.
**Rule:** a test must never call real Firebase. Mock `ai/hybrid-client.ts` in unit tests.

## Unit tests (must pass before D8 freeze)

| ID | Area | Cases | Pass criteria |
|---|---|---|---|
| T01 | `profileToTags` | A, B, C; profile with `notes`, `displayName`, `contacts` filled | A → contains `Mobility_WheelchairManual, Floor_2plus, Alone_Yes, Region_BD`; B adds `Device_Ventilator, Hearing_Deaf`; every output tag ∈ allow-list (SCHEMAS §2); no output contains any substring of notes/name/contacts |
| T02 | `complexityScore` | A, B, C; profile with 5 needs + 2 devices | A = 1, B = 4, C = 0, max case = 9; floor/alone/pets change nothing |
| T03 | `buildBasePlan` | A and B with flood pack; A with cyclone pack; phase filter `now` | Step IDs and default variants exactly equal SCHEMAS §5 table; phase filter rule: active phase P returns steps with phase ≥ P (so `now` returns `now` + `after`; no signal returns all); output deterministic across 100 runs |
| T04 | `decideRoute` | One case per row R0–R12 + two boundary cases (score = threshold − 1, = threshold) | `ruleId` and `route` equal the PLAN §5 row; `reason` equals template with placeholders filled; first-match order respected when two rows could match (e.g. offline + battery low → R2) |
| T05 | `toCloudTokens` + `buildPrompt` | B with `displayName="Rahim"`, `notes="insulin 10u, flat 4B Road 7"`, contacts, device label | Prompt string contains none of: `Rahim`, `insulin`, `4B`, `Road`, phone digits, device label; contains only allow-listed tags + pack/step/variant IDs; snapshot stored |
| T06 | `validateAiOutput` | Each entry in `unsafe-ai-outputs.json`: (a) not JSON (b) unknown stepId `hide-in-basement` (c) variantId not eligible (d) mandatory `never-enter-floodwater` missing (e) fixedOrder step moved (f) duplicate step (g) reasonCode `trust-me` (h) 500 selections (i) valid output | a–h rejected with codes V1…V8 respectively, plan returned = base plan unchanged; (i) accepted and merged; violation strings match `V\d:` format |
| T07 | Safety override flow | Mock hybrid client returns case (b)+(d) | UI state shows "AI output rejected: V2, V4"; displayed steps identical to base plan; ledger entry `outcome="ai-rejected"` with violations; second failure → next request routes R3 |
| T09 | Expiry/review | `expired-pack.json` (one step `expiresOn` yesterday); one step `pending-verification`; step expiring in 20 days | Expired step shows label state `expired`; router returns R1; 20-day step → `expiring`; healthy pack → `packHealthy=true` |
| T12 | i18n completeness | Every pack × each language in `pack.languages` | Every `textKey`, `explanationKeys`, `title`, `disclaimerKey` exists and is non-empty; missing key in a language NOT listed falls back to English (S10); no key returns empty string |

## Integration / manual tests

| ID | Area | Steps | Pass criteria |
|---|---|---|---|
| T08 | Offline PWA | Build + `npm run preview` (or Hosting URL); load once; DevTools → Network Offline (and real airplane mode); hard reload | App loads; profile and all packs render; emergency numbers shown; router shows R4 or R5; no failed-request error UI; Lighthouse PWA "installable" passes |
| T10 | Data export / delete | Fill profile, create share, ledger entries → Export → Delete all | Export JSON contains profile + ledger, valid JSON; after delete: IndexedDB empty, caches for user data empty (app shell may remain), Firestore share doc gone, user signed out; app returns to Welcome |
| T11 | Sharing (Firestore rules) | Use Firebase emulator or console Rules Playground: create share as user U1; read as anonymous U2 by ID; list collection; read after `expiresAt`; delete as U2 | create OK, get by ID OK, list DENIED, get after expiry DENIED, delete by non-owner DENIED |
| T13 | Hybrid inference (real) | (1) Builder laptop, online, profile A → plan; (2) profile B; (3) supported Chrome machine with Nano `available`, profile A online and offline | (1) route R11, badge IN_CLOUD, `inferenceSource="IN_CLOUD"`, Model pill "Unavailable — Cloud fallback"; (2) R6, IN_CLOUD; (3) online R10 badge ON_DEVICE, offline R4 badge ON_DEVICE; latency shown for each |
| T14 | App Check | Deployed URL normal call; then call from a copied page on another origin / with App Check init removed | Normal call succeeds; unattested call fails with App Check error (TODO-verify exact error text); app falls back to L4 with reason "AI unavailable (…)" |
| T15 | Accessibility (self-test, no claim of user testing) | Lighthouse a11y; axe DevTools on all 15 screens; keyboard-only full flow; NVDA (Windows) or TalkBack (Chrome Android) read plan; 200% text; high-contrast; `prefers-reduced-motion` | Lighthouse a11y ≥ 95; axe: 0 critical/serious; every control reachable and visible focus; screen reader announces step order, route badge text and expiry; no text clipped at 200%; no animation under reduced motion; results in `docs/a11y-report.md` |
| T16 | Battery saver / slow network | Toggle battery saver; DevTools throttle "Slow 3G" / custom RTT 2000 ms | Battery saver → R2, animations off; slow network with Nano → R9; without Nano → R11 with timeout → L4 within `ai_timeout_ms` + 500 ms |
| T17 | Secrets hygiene | `npm run check-secrets`; inspect `.env.example`; `git log -p` grep | No API keys other than the public Firebase web config in git history (TODO-verify: decide whether to keep web config only in `.env`; recommended); no debug token anywhere; `.env.example` values empty |

## Demo-video proof tests (record on D9; each must be visible on screen)

| Proof | Setup | What the camera must show |
|---|---|---|
| P1 Offline | Airplane mode ON (OS tray visible) | Test-mode flood signal → full plan, emergency number, R4/R5 reason |
| P2 Hybrid | Supported Chrome (Nano Ready) then complex profile | Badge ON_DEVICE with R4/R10 reason, then IN_CLOUD with R6 reason; Inspector shows `inferenceSource` and ms for both |
| P3 Safety override | Test mode → "Inject unsafe AI output" | Rejection banner with V-codes; plan unchanged; ledger entry `ai-rejected` |

## Release gate (end of D8)
All of T01–T12 green in CI (`npm test`), T08, T10, T13(1–2), T14, T15, T17 PASS. T13(3) PASS or documented as "not recorded" in README limitations.
